"""Runs as agent-standup board rows and timelines.

The standup page reads a session as a list of agents and a timeline of events
(`user`, `say`, `order`, `tools`, `results`, `finish`). A run supplies them from
three stores: its transcript (the prompt, the answers and every tool call once
recorded), `agent_runs.activity` (the steps the lead and each delegate are taking
now, written by the heartbeat) and the delegate rows written when it ends.
Every event carries a key derived from what it shows, so a step read from the
activity while the run is going and the same step read from the transcript
afterwards are one event to the page, which merges a delta by key.
"""

import json
import re
from collections import Counter
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import cast
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.live_delegations import ActivityMember, ActivityStep, RunActivity
from app.core.exceptions import NotFoundError
from app.core.permissions import AuthContext
from app.db.models.agent_run import AgentRun, RunStatus, ToolApproval
from app.db.models.conversation import Message
from app.repositories import conversation as conversation_repo
from app.repositories import standup as standup_repo
from app.schemas.standup import (
    StandupAgent,
    StandupBoardRow,
    StandupCost,
    StandupCurrent,
    StandupEvent,
    StandupResult,
    StandupResync,
    StandupSession,
    StandupState,
    StandupTool,
    StandupToolDetail,
    StandupToolKind,
)

PROJ = "nexa"
LEAD = "main"
ACTIVE = frozenset({RunStatus.RUNNING, RunStatus.AWAITING_APPROVAL, RunStatus.AWAITING_ANSWER})
BLOCKED = frozenset({RunStatus.AWAITING_APPROVAL, RunStatus.AWAITING_ANSWER})
BOARD_WINDOW = timedelta(hours=24)
TRANSCRIPT_LIMIT = 500
OUT_LIMIT = 2000
ARG_LIMIT = 200

# Checked in order: `write_file` names a file but edits it, `web_search` searches
# the web. The first family whose word appears in the tool's name wins.
_TOOL_KINDS: tuple[tuple[StandupToolKind, tuple[str, ...]], ...] = (
    ("edit", ("write", "edit", "patch")),
    ("web", ("web", "fetch", "browse", "http", "url")),
    ("grep", ("search", "grep", "find")),
    ("cmd", ("bash", "command", "exec", "shell")),
    ("read", ("read", "file")),
)


def tool_kind(name: str) -> StandupToolKind | None:
    """The page's family for a tool, from its name; `None` when no family fits."""
    lowered = name.lower()
    for kind, words in _TOOL_KINDS:
        if any(word in lowered for word in words):
            return kind
    return None


def _ms(moment: datetime) -> int:
    return int(moment.timestamp() * 1000)


def _iso_ms(value: str) -> int:
    return _ms(datetime.fromisoformat(value))


def _clip(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _arg(args: dict[str, object]) -> str:
    """The first text argument, else the arguments as JSON - what the page prints beside the tool."""
    for value in args.values():
        if isinstance(value, str) and value:
            return _clip(value, ARG_LIMIT)
    return _clip(json.dumps(args, default=str), ARG_LIMIT) if args else ""


def _member_id(key: str) -> str:
    return "m-" + re.sub(r"[^\w.\-]", "-", key)[:60]


def _tool(call_id: str, name: str, arg: str) -> StandupTool:
    kind = tool_kind(name)
    return StandupTool(
        id=call_id, name=name, arg=arg, d=None if kind is None else StandupToolDetail(kind=kind)
    )


def _activity(run: AgentRun) -> RunActivity:
    stored = cast(RunActivity | None, run.activity)
    return stored if stored is not None else {"lead": [], "members": []}


def _status(run: AgentRun) -> RunStatus:
    return RunStatus(run.status)


def _started(run: AgentRun) -> datetime:
    return run.started_at or run.created_at


def current_tool(activity: RunActivity) -> str:
    """The tool of the latest step still unanswered, the lead's or a delegate's."""
    steps = [
        *activity["lead"],
        *(step for member in activity["members"] for step in member["steps"]),
    ]
    open_steps = [step for step in steps if step["end"] is None]
    return max(open_steps, key=lambda step: step["at"])["tool"] if open_steps else ""


def board_row(
    run: AgentRun, agent_name: str, approval: ToolApproval | None, *, now: datetime
) -> StandupBoardRow:
    """One run as a board card: running works, a parked run is blocked, the rest is idle and done."""
    activity = _activity(run)
    status = _status(run)
    moved = max(
        moment
        for moment in (_started(run), run.heartbeat_at, run.ended_at, run.updated_at)
        if moment is not None
    )
    state: StandupState
    ask: str | None = None
    tool = ""
    if status == RunStatus.RUNNING:
        state, since, tool = "working", _started(run), current_tool(activity)
    elif status in BLOCKED:
        state = "blocked"
        since = approval.created_at if approval is not None else moved
        ask = approval.tool_id if approval is not None else "question"
    else:
        state, since = "idle", run.ended_at or moved
    members = activity["members"]
    return StandupBoardRow(
        proj=PROJ,
        id=str(run.id),
        title=agent_name,
        mtime=_ms(moved),
        state=state,
        tool=tool,
        age_ms=max(0, _ms(now) - _ms(moved)),
        sub_active=sum(1 for member in members if member["until"] is None),
        sub_total=len(members),
        asked=_ms(_started(run)),
        since=_ms(since),
        ask=ask,
        done=True if state == "idle" else None,
    )


class _Timeline:
    """Events gathered in any order; `events()` sorts them and sets `t`."""

    def __init__(self) -> None:
        self.items: list[StandupEvent] = []
        self.keys: set[str] = set()

    def add(self, event: StandupEvent) -> None:
        if event.k not in self.keys:
            self.keys.add(event.k)
            self.items.append(event)

    def steps(self, agent: str, prefix: str, steps: Sequence[ActivityStep]) -> None:
        for step in steps:
            self.add(
                StandupEvent(
                    k=f"{prefix}t:{step['id']}",
                    ts=_iso_ms(step["at"]),
                    agent=agent,
                    kind="tools",
                    tools=[_tool(step["id"], step["tool"], _clip(step["title"] or "", ARG_LIMIT))],
                )
            )
            if step["end"] is not None:
                self.add(
                    StandupEvent(
                        k=f"{prefix}r:{step['id']}",
                        ts=_iso_ms(step["end"]),
                        agent=agent,
                        kind="results",
                        items=[StandupResult(id=step["id"], err=step["ok"] is False, out="")],
                    )
                )

    def events(self) -> list[StandupEvent]:
        ordered = sorted(self.items, key=lambda event: event.ts)
        first = ordered[0].ts if ordered else 0
        return [event.model_copy(update={"t": event.ts - first}) for event in ordered]


def _transcript(timeline: _Timeline, messages: Sequence[Message]) -> set[str]:
    """The prompt, the lead's answers and its recorded tool calls; returns the call ids it held."""
    call_ids: set[str] = set()
    for message in messages:
        at = _ms(message.created_at)
        if message.role == "user":
            timeline.add(
                StandupEvent(
                    k=f"u:{message.id}", ts=at, agent="user", kind="user", text=message.content
                )
            )
            continue
        for call in message.tool_calls:
            call_ids.add(call.tool_call_id)
            timeline.add(
                StandupEvent(
                    k=f"lt:{call.tool_call_id}",
                    ts=_ms(call.started_at),
                    agent=LEAD,
                    kind="tools",
                    tools=[_tool(call.tool_call_id, call.tool_name, _arg(call.args))],
                )
            )
            if call.status != "pending":
                timeline.add(
                    StandupEvent(
                        k=f"lr:{call.tool_call_id}",
                        ts=_ms(call.completed_at or call.started_at),
                        agent=LEAD,
                        kind="results",
                        items=[
                            StandupResult(
                                id=call.tool_call_id,
                                err=call.status != "completed",
                                out=_clip(call.result or "", OUT_LIMIT),
                            )
                        ],
                    )
                )
        if message.role == "assistant" and message.content:
            timeline.add(
                StandupEvent(
                    k=f"s:{message.id}", ts=at, agent=LEAD, kind="say", text=message.content
                )
            )
    return call_ids


def _member(timeline: _Timeline, member: ActivityMember) -> StandupAgent:
    agent_id = _member_id(member["key"])
    since = _iso_ms(member["since"])
    timeline.add(
        StandupEvent(
            k=f"o:{member['key']}",
            ts=since,
            agent=LEAD,
            to=agent_id,
            kind="order",
            title=member["name"],
            text=member["name"],
        )
    )
    timeline.steps(agent_id, f"m:{member['key']}:", member["steps"])
    if member["until"] is not None:
        timeline.add(
            StandupEvent(
                k=f"f:{member['key']}",
                ts=_iso_ms(member["until"]),
                agent=agent_id,
                to=LEAD,
                kind="finish",
            )
        )
    return StandupAgent(
        id=agent_id,
        name=member["name"],
        role=member["name"],
        type="agent",
        parent=LEAD,
        started_at=since,
    )


def _child(timeline: _Timeline, child: AgentRun, name: str) -> StandupAgent:
    agent_id = f"c-{child.id}"
    started = _ms(_started(child))
    timeline.add(
        StandupEvent(
            k=f"o:{child.id}",
            ts=started,
            agent=LEAD,
            to=agent_id,
            kind="order",
            title=name,
            text=name,
        )
    )
    if child.ended_at is not None:
        timeline.add(
            StandupEvent(
                k=f"f:{child.id}", ts=_ms(child.ended_at), agent=agent_id, to=LEAD, kind="finish"
            )
        )
    return StandupAgent(
        id=agent_id, name=name, role=name, type="agent", parent=LEAD, started_at=started
    )


def build_session(
    run: AgentRun,
    agent_name: str,
    messages: Sequence[Message],
    approvals: Sequence[ToolApproval],
    children: Sequence[tuple[AgentRun, str]],
) -> StandupSession:
    """The whole timeline of one run, as the page's `/api/session` answers it."""
    activity = _activity(run)
    status = _status(run)
    final = status not in ACTIVE
    timeline = _Timeline()
    recorded = _transcript(timeline, messages)
    # Once a run has ended its transcript holds every call the lead made; while it
    # goes, the activity holds the calls the transcript has not been written with yet.
    # A call in both is keyed alike, and the transcript's copy, added first, is kept.
    if not final or not recorded:
        timeline.steps(LEAD, "l", activity["lead"])
    agents = [StandupAgent(id=LEAD, role="Lead", type="main", name=agent_name)]
    members = activity["members"]
    agents.extend(_member(timeline, member) for member in members)
    # A delegate row is the same delegation as an activity member for the same
    # agent; only the rows beyond what the activity counted are drawn again.
    represented = Counter(member["agent_id"] for member in members)
    for child, name in children:
        if represented[str(child.agent_id)] > 0:
            represented[str(child.agent_id)] -= 1
            continue
        agents.append(_child(timeline, child, name))
    waiting_since = _ms(run.heartbeat_at or run.updated_at or _started(run))
    if status == RunStatus.AWAITING_APPROVAL:
        for approval in approvals:
            timeline.add(
                StandupEvent(
                    k=f"w:{approval.id}",
                    ts=_ms(approval.created_at),
                    agent=LEAD,
                    kind="say",
                    text=f"Waiting for approval: {approval.tool_id}",
                )
            )
    elif status == RunStatus.AWAITING_ANSWER:
        timeline.add(
            StandupEvent(
                k=f"w:{run.id}",
                ts=waiting_since,
                agent=LEAD,
                kind="say",
                text="Waiting for an answer",
            )
        )
    events = timeline.events()
    return StandupSession(
        id=str(run.id),
        proj=PROJ,
        project=agent_name,
        agents=agents,
        events=events,
        ep=f"{run.id}:{'final' if final else 'live'}",
        seq=len(events),
        duration_ms=events[-1].ts - events[0].ts if events else 0,
        cost=StandupCost(usd=float(run.cost_usd), final=final),
    )


def delta(
    session: StandupSession, *, after: int | None, ep: str | None
) -> StandupSession | StandupResync:
    """The page's delta protocol: the whole envelope, nothing new, or a resync for another feed."""
    if after is None:
        return session
    if ep != session.ep or after < 0 or after > session.seq:
        return StandupResync()
    if after == session.seq:
        return session.model_copy(update={"events": []})
    return session


class StandupService:
    """Runs of the caller's organization as the standup page's board, call and timeline."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def board(self, ctx: AuthContext, *, limit: int) -> list[StandupBoardRow]:
        """Top-level runs still going or ended within a day, newest first."""
        now = datetime.now(UTC)
        runs = await standup_repo.board_runs(
            self.db,
            organization_id=ctx.organization_id,
            active=ACTIVE,
            ended_since=now - BOARD_WINDOW,
            limit=limit,
        )
        blocked = [run.id for run, _ in runs if run.status == RunStatus.AWAITING_APPROVAL]
        approvals: dict[UUID, ToolApproval] = {}
        for approval in await standup_repo.pending_approvals(
            self.db, organization_id=ctx.organization_id, run_ids=blocked
        ):
            approvals.setdefault(approval.run_id, approval)
        return [board_row(run, name, approvals.get(run.id), now=now) for run, name in runs]

    async def current(self, ctx: AuthContext, run_id: UUID | None) -> StandupCurrent:
        """The run asked for when it is the organization's, else the newest going, else the newest."""
        if run_id is not None:
            found = await standup_repo.top_level_run(
                self.db, organization_id=ctx.organization_id, run_id=run_id
            )
            if found is not None:
                return StandupCurrent(proj=PROJ, id=str(run_id))
        latest = await standup_repo.latest_top_level_run_id(
            self.db, organization_id=ctx.organization_id, active=ACTIVE
        )
        return StandupCurrent(proj=PROJ, id=None if latest is None else str(latest))

    async def session(
        self, ctx: AuthContext, run_id: UUID, *, after: int | None, ep: str | None
    ) -> StandupSession | StandupResync:
        """One top-level run's timeline, whole or as a delta.

        Raises:
            NotFoundError: The run is not a top-level run of the caller's
                organization - another tenant's, a delegate's or nobody's read alike.
        """
        found = await standup_repo.top_level_run(
            self.db, organization_id=ctx.organization_id, run_id=run_id
        )
        if found is None:
            raise NotFoundError(message="Run not found", details={"run_id": str(run_id)})
        run, agent_name = found
        messages = await conversation_repo.get_messages_by_run(
            self.db, run.id, limit=TRANSCRIPT_LIMIT, include_tool_calls=True
        )
        approvals = (
            await standup_repo.pending_approvals(
                self.db, organization_id=ctx.organization_id, run_ids=[run.id]
            )
            if run.status == RunStatus.AWAITING_APPROVAL
            else []
        )
        children = await standup_repo.child_runs(
            self.db, organization_id=ctx.organization_id, parent_run_id=run.id
        )
        return delta(
            build_session(run, agent_name, messages, approvals, children), after=after, ep=ep
        )
