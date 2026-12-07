"""Which delegations a run has open right now, for a surface outside the chat.

A delegate's own `AgentRun` row is written when the delegating run ends, because
until then its cost is still being measured (`AgentRunnerService._write_delegations`).
So while the lead of a team is waiting on its architect, run history shows one
running run - the lead's - and nothing anywhere says the architect is working.
The chat that started the run knows, from the `subagent_*` frames, but only that
tab hears them, and a surface without a sink hears nothing at all.

This is the record that does not depend on a sink: the delegation journal opens
an entry when a delegation begins and closes it when the delegation stops
working, and the run's heartbeat writes what is open onto the run's row
(`agent_runs.delegating`). A delegation stopped for a person is closed - it is
waiting, not working - and so is one the run cancelled.

The registry is held in a context variable set for the length of a run, so every
level of a delegation tree and every background delegation task started inside
it writes into the same object: a task copies its context, and the copy refers
to the same registry. Outside a run - a preview, a test - there is no registry
and every call here does nothing.

The same registry keeps the run's **activity**: every tool call the run's own
agent and each of its delegates made, as steps, written to
`agent_runs.activity` (Nexa Standup draws the run from it). The transcript has the
lead's steps only once the run ends, and a delegate's steps nowhere at all, so
this is the one record of who did what while it happens - and, for a delegate,
after. It is bounded: `MAX_STEPS` per participant and `MAX_MEMBERS` delegations,
the oldest dropped first, each title cut to `MAX_TITLE` characters.
"""

from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import NotRequired, TypedDict
from uuid import UUID

OpenDelegation = dict[str, str | None]
"""One delegation as `agent_runs.delegating` stores it: `name`, `agent_id`, `since`."""

MAX_STEPS = 60
MAX_MEMBERS = 40
MAX_TITLE = 120


class ActivityStep(TypedDict):
    """One tool call: started `at`, answered at `end` (null while it runs), `ok` once answered."""

    id: str
    tool: str
    title: str | None
    at: str
    end: str | None
    ok: bool | None


class ActivityMember(TypedDict):
    """One delegation of the run, open or closed, with the steps its delegate took."""

    key: str
    name: str
    agent_id: str | None
    since: str
    until: str | None
    steps: list[ActivityStep]


class RunActivity(TypedDict):
    """What `agent_runs.activity` stores: the lead's steps and every delegation's."""

    lead: list[ActivityStep]
    members: list[ActivityMember]
    updated_at: NotRequired[str]


def _now() -> str:
    return datetime.now(UTC).isoformat()


@dataclass
class LiveDelegations:
    """The delegations one run has open, keyed by the journal's ledger key, and its activity."""

    open: dict[str, OpenDelegation] = field(default_factory=dict)
    lead: list[ActivityStep] = field(default_factory=list)
    members: dict[str, ActivityMember] = field(default_factory=dict)

    def snapshot(self) -> list[OpenDelegation]:
        """What is open, oldest first; an empty list when nothing is."""
        return sorted(self.open.values(), key=lambda entry: entry["since"] or "")

    def activity(self) -> RunActivity:
        """Every step so far, the lead's and each delegation's, members oldest first."""
        return {
            "lead": list(self.lead),
            "members": sorted(self.members.values(), key=lambda member: member["since"]),
            "updated_at": _now(),
        }

    def resume(self, stored: RunActivity | None) -> None:
        """Carry what an earlier leg of the run recorded, so a resume does not erase it."""
        if not stored:
            return
        self.lead = list(stored.get("lead") or []) + self.lead
        for member in stored.get("members") or []:
            self.members.setdefault(member["key"], member)

    def _steps(self, key: str | None) -> list[ActivityStep] | None:
        if key is None:
            return self.lead
        member = self.members.get(key)
        return None if member is None else member["steps"]

    def step_started(self, key: str | None, *, call_id: str, tool: str, title: str | None) -> None:
        steps = self._steps(key)
        if steps is None:
            return
        steps.append(
            {
                "id": call_id,
                "tool": tool,
                "title": None if title is None else title[:MAX_TITLE],
                "at": _now(),
                "end": None,
                "ok": None,
            }
        )
        del steps[:-MAX_STEPS]

    def step_ended(self, key: str | None, *, call_id: str, ok: bool) -> None:
        for step in reversed(self._steps(key) or []):
            if step["id"] == call_id:
                step["end"] = _now()
                step["ok"] = ok
                return

    def member_opened(self, key: str, *, name: str, agent_id: str | None, since: str) -> None:
        self.members[key] = {
            "key": key,
            "name": name,
            "agent_id": agent_id,
            "since": since,
            "until": None,
            "steps": [],
        }
        while len(self.members) > MAX_MEMBERS:
            oldest = min(self.members.values(), key=lambda member: member["since"])
            del self.members[oldest["key"]]

    def member_closed(self, key: str) -> None:
        member = self.members.get(key)
        if member is not None:
            member["until"] = _now()


_LIVE: ContextVar[LiveDelegations | None] = ContextVar("live_delegations", default=None)


@contextmanager
def tracking() -> Generator[LiveDelegations]:
    """Open a registry for the run executing in this context, and close it after."""
    live = LiveDelegations()
    token = _LIVE.set(live)
    try:
        yield live
    finally:
        _LIVE.reset(token)


def opened(key: str, *, name: str, agent_id: UUID | None) -> None:
    """Record that a delegation began working."""
    live = _LIVE.get()
    if live is not None:
        since = _now()
        agent = None if agent_id is None else str(agent_id)
        live.open[key] = {"name": name, "agent_id": agent, "since": since}
        live.member_opened(key, name=name, agent_id=agent, since=since)


def closed(key: str) -> None:
    """Record that a delegation stopped working, however it stopped."""
    live = _LIVE.get()
    if live is not None:
        live.open.pop(key, None)
        live.member_closed(key)


def step_started(key: str | None, *, call_id: str, tool: str, title: str | None) -> None:
    """Record a tool call beginning: the lead's when `key` is None, else that delegation's."""
    live = _LIVE.get()
    if live is not None:
        live.step_started(key, call_id=call_id, tool=tool, title=title)


def step_ended(key: str | None, *, call_id: str, ok: bool) -> None:
    """Record a tool call answered, `ok` false when it raised."""
    live = _LIVE.get()
    if live is not None:
        live.step_ended(key, call_id=call_id, ok=ok)
