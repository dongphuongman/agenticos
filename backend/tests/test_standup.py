"""Runs as agent-standup board rows and timelines - the mapping, without a database.

The reads are proven against Postgres in `tests/integration/test_standup_access.py`;
here each status, step and delta branch is pinned to what the page will draw.
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.core.permissions import AuthContext, OrgRoleName
from app.db.models.agent_run import AgentRun, ToolApproval
from app.db.models.conversation import Message, ToolCall
from app.repositories import standup as standup_repo
from app.schemas.standup import StandupResync, StandupSession
from app.services import standup
from app.services.standup import StandupService, board_row, build_session, delta, tool_kind

pytestmark = pytest.mark.anyio

T0 = datetime(2026, 12, 7, 9, 0, tzinfo=UTC)


def _at(seconds: float) -> datetime:
    return T0 + timedelta(seconds=seconds)


def _iso(seconds: float) -> str:
    return _at(seconds).isoformat()


def _step(
    call_id: str, tool: str, *, at: float, end: float | None = None, ok: bool | None = None
) -> dict:
    return {
        "id": call_id,
        "tool": tool,
        "title": f"{tool} title",
        "at": _iso(at),
        "end": None if end is None else _iso(end),
        "ok": ok,
    }


def _member(
    key: str, *, agent_id: str | None, since: float, until: float | None, steps: list[dict]
) -> dict:
    return {
        "key": key,
        "name": f"Delegate {key}",
        "agent_id": agent_id,
        "since": _iso(since),
        "until": until and _iso(until),
        "steps": steps,
    }


def _run(
    status: str = "running", *, activity: dict | None = None, ended: float | None = None
) -> AgentRun:
    return AgentRun(
        id=uuid4(),
        organization_id=uuid4(),
        agent_id=uuid4(),
        status=status,
        started_at=T0,
        created_at=T0,
        updated_at=_at(5),
        heartbeat_at=_at(6),
        ended_at=None if ended is None else _at(ended),
        cost_usd=Decimal("0.125"),
        activity=activity,
    )


def _approval(run: AgentRun, *, at: float = 3) -> ToolApproval:
    return ToolApproval(
        id=uuid4(),
        run_id=run.id,
        organization_id=run.organization_id,
        tool_id="send_email",
        created_at=_at(at),
    )


def _message(role: str, content: str, *, at: float, calls: list[ToolCall] | None = None) -> Message:
    message = Message(id=uuid4(), role=role, content=content, created_at=_at(at))
    message.tool_calls = calls or []
    return message


def _call(
    call_id: str, name: str, *, status: str, args: dict, result: str | None = None, at: float = 1
) -> ToolCall:
    return ToolCall(
        tool_call_id=call_id,
        tool_name=name,
        args=args,
        result=result,
        status=status,
        started_at=_at(at),
        completed_at=None if status == "pending" else _at(at + 1),
    )


@pytest.mark.parametrize(
    ("name", "kind"),
    [
        ("read_file", "read"),
        ("write_file", "edit"),
        ("edit_document", "edit"),
        ("run_bash", "cmd"),
        ("execute_code", "cmd"),
        ("grep", "grep"),
        ("knowledge_search", "grep"),
        ("web_search", "web"),
        ("fetch_url", "web"),
        ("ask_question", None),
    ],
)
def test_a_tool_is_drawn_in_the_family_its_name_names(name: str, kind: str | None) -> None:
    assert tool_kind(name) == kind


def test_a_running_run_works_in_its_latest_unanswered_step() -> None:
    activity = {
        "lead": [_step("a", "read_file", at=1, end=2, ok=True), _step("b", "web_search", at=3)],
        "members": [
            _member("k1", agent_id=None, since=2, until=None, steps=[_step("c", "run_bash", at=4)]),
            _member("k2", agent_id=None, since=2, until=5, steps=[]),
        ],
    }
    row = board_row(_run(activity=activity), "Clerk", None, now=_at(10))

    assert (row.state, row.tool, row.sub_active, row.sub_total) == ("working", "run_bash", 1, 2)
    assert row.since == row.asked == int(T0.timestamp() * 1000)
    assert row.age_ms == 4000
    assert row.done is None and row.ask is None
    assert row.proj == "nexa" and row.title == "Clerk"


def test_a_running_run_with_no_open_step_names_no_tool() -> None:
    assert board_row(_run(), "Clerk", None, now=_at(10)).tool == ""


def test_a_parked_run_is_blocked_on_the_tool_it_asked_for() -> None:
    run = _run("awaiting_approval")
    row = board_row(run, "Clerk", _approval(run, at=3), now=_at(10))

    assert (row.state, row.ask, row.since) == (
        "blocked",
        "send_email",
        int(_at(3).timestamp() * 1000),
    )


def test_a_run_awaiting_an_answer_is_blocked_on_a_question() -> None:
    row = board_row(_run("awaiting_answer"), "Clerk", None, now=_at(10))

    assert (row.state, row.ask) == ("blocked", "question")


@pytest.mark.parametrize(
    "status",
    ["completed", "failed", "cancelled", "budget_exceeded", "guardrail_blocked", "loop_stopped"],
)
def test_an_ended_run_is_idle_and_done(status: str) -> None:
    row = board_row(_run(status, ended=8), "Clerk", None, now=_at(10))

    assert (row.state, row.done, row.since, row.mtime) == (
        "idle",
        True,
        int(_at(8).timestamp() * 1000),
        int(_at(8).timestamp() * 1000),
    )


def test_an_ended_run_with_no_end_recorded_is_idle_since_it_last_moved() -> None:
    row = board_row(_run("failed"), "Clerk", None, now=_at(10))

    assert row.since == int(_at(6).timestamp() * 1000)


def test_an_ended_run_draws_its_transcript_and_its_delegates() -> None:
    long = "x" * 5000
    messages = [
        _message("user", "Summarise the quarter", at=0),
        _message(
            "assistant",
            "",
            at=1,
            calls=[
                _call("t1", "read_file", status="completed", args={"path": "q3.csv"}, result=long),
                _call("t2", "run_bash", status="failed", args={"n": 3}, result=None, at=3),
                _call("t3", "lookup", status="pending", args={}, at=4),
            ],
        ),
        _message("assistant", "Revenue rose 4%.", at=9),
    ]
    represented, extra = _run("completed", ended=8), _run("completed")
    extra.started_at = _at(6)
    member = _member(
        "task-1",
        agent_id=str(represented.agent_id),
        since=5,
        until=7,
        steps=[_step("m1", "fetch_url", at=6, end=6.5, ok=False)],
    )
    activity = {
        "lead": [_step("t1", "read_file", at=1, end=2, ok=True), _step("only-live", "grep", at=2)],
        "members": [member],
    }
    run = _run("completed", activity=activity, ended=10)

    session = build_session(
        run, "Clerk", messages, [], [(represented, "Analyst"), (extra, "Writer")]
    )

    assert session.ep == f"{run.id}:final" and session.cost.final and session.cost.usd == 0.125
    assert [a.id for a in session.agents] == ["main", "m-task-1", f"c-{extra.id}"]
    assert session.agents[1].started_at == int(_at(5).timestamp() * 1000)
    kinds = [(e.agent, e.kind) for e in session.events]
    assert kinds[0] == ("user", "user") and kinds[-1] == ("main", "say")
    assert ("m-task-1", "finish") in kinds
    assert [e.to for e in session.events if e.kind == "order"] == ["m-task-1", f"c-{extra.id}"]
    assert "lt:only-live" not in {e.k for e in session.events}
    by_key = {e.k: e for e in session.events}
    first = by_key["lt:t1"].tools[0]
    assert (first.arg, first.d.kind) == ("q3.csv", "read")
    assert by_key["lt:t2"].tools[0].arg == '{"n": 3}'
    assert by_key["lt:t3"].tools[0].arg == "" and "lr:t3" not in by_key
    result = by_key["lr:t1"].items[0]
    assert (result.err, len(result.out), result.out[-1]) == (False, standup.OUT_LIMIT, "…")
    assert by_key["lr:t2"].items[0].err and by_key["lr:t2"].items[0].out == ""
    assert by_key["m:task-1:r:m1"].items[0].err
    assert session.events[0].t == 0 and session.duration_ms == session.events[-1].t
    assert session.seq == len(session.events)


def test_a_running_run_draws_the_steps_its_transcript_does_not_hold_yet() -> None:
    activity = {
        "lead": [_step("t1", "read_file", at=1, end=2, ok=True), _step("t2", "lookup", at=3)],
        "members": [],
    }
    messages = [
        _message(
            "assistant", "", at=1, calls=[_call("t1", "read_file", status="completed", args={})]
        )
    ]

    session = build_session(_run(activity=activity), "Clerk", messages, [], [])

    keys = [e.k for e in session.events]
    assert session.ep.endswith(":live") and not session.cost.final
    assert keys.count("lt:t1") == 1 and "lt:t2" in keys and "lr:t2" not in keys
    assert next(e for e in session.events if e.k == "lt:t2").tools[0].d is None


def test_a_parked_run_says_which_tool_it_waits_on() -> None:
    run = _run("awaiting_approval")

    session = build_session(run, "Clerk", [], [_approval(run)], [])

    assert [(e.kind, e.text) for e in session.events] == [
        ("say", "Waiting for approval: send_email")
    ]


def test_a_run_waiting_for_an_answer_says_so() -> None:
    session = build_session(_run("awaiting_answer"), "Clerk", [], [], [])

    assert [(e.kind, e.text) for e in session.events] == [("say", "Waiting for an answer")]


def test_an_empty_run_is_an_empty_timeline() -> None:
    session = build_session(_run("completed", ended=1), "Clerk", [], [], [])

    assert (session.events, session.seq, session.duration_ms) == ([], 0, 0)


def _session() -> StandupSession:
    activity = {"lead": [_step("a", "grep", at=1)], "members": []}
    return build_session(_run(activity=activity), "Clerk", [_message("user", "hi", at=0)], [], [])


def test_without_a_position_the_page_gets_the_whole_timeline() -> None:
    session = _session()
    assert delta(session, after=None, ep=None) is session


def test_a_position_on_another_feed_is_told_to_resync() -> None:
    session = _session()
    assert isinstance(delta(session, after=0, ep="other:live"), StandupResync)
    assert isinstance(delta(session, after=session.seq + 1, ep=session.ep), StandupResync)
    assert isinstance(delta(session, after=-1, ep=session.ep), StandupResync)


def test_a_page_that_is_up_to_date_gets_no_events() -> None:
    session = _session()
    answer = delta(session, after=session.seq, ep=session.ep)
    assert isinstance(answer, StandupSession) and answer.events == [] and answer.seq == session.seq


def test_a_page_behind_gets_every_event_to_merge_by_key() -> None:
    session = _session()
    answer = delta(session, after=1, ep=session.ep)
    assert isinstance(answer, StandupSession) and len(answer.events) == session.seq == 2


def _ctx() -> AuthContext:
    return AuthContext(user_id=uuid4(), organization_id=uuid4(), role=OrgRoleName.OPERATOR.value)


async def test_the_board_reads_pending_decisions_only_for_parked_runs(
    monkeypatch, mock_db_session
) -> None:
    parked, going = _run("awaiting_approval"), _run()
    first, second = _approval(parked, at=2), _approval(parked, at=4)
    second.tool_id = "later"
    pending = AsyncMock(return_value=[first, second])
    monkeypatch.setattr(
        standup_repo, "board_runs", AsyncMock(return_value=[(parked, "A"), (going, "B")])
    )
    monkeypatch.setattr(standup_repo, "pending_approvals", pending)

    rows = await StandupService(mock_db_session).board(_ctx(), limit=10)

    assert [r.ask for r in rows] == ["send_email", None]
    assert pending.await_args.kwargs["run_ids"] == [parked.id]
