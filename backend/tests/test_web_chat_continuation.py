"""A web chat run is continued on the server after its last call is decided.

What has to hold: the continuation runs as the person who decided, once, on its own
session; a run somebody already continued, or that parked again on other calls, is
left alone; a decider who may no longer continue it leaves it parked; and nothing
the background task meets is ever raised.
"""

import logging
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.audit import current_impersonator, set_impersonator
from app.core.exceptions import BadRequestError, RunExecutionError
from app.core.permissions import AuthContext, OrgRoleName
from app.db.models.agent_run import ApprovalStatus, RunStatus
from app.services.web_chat_continuation import continue_in_web_chat

pytestmark = pytest.mark.anyio

_MODULE = "app.services.web_chat_continuation"
ORG = uuid.uuid4()
RUN = uuid.uuid4()
DECIDER = uuid.uuid4()
APPROVAL = uuid.uuid4()


def _run(
    *,
    status: str = RunStatus.AWAITING_APPROVAL.value,
    parked_on: tuple[uuid.UUID, ...] = (APPROVAL,),
    user_id: uuid.UUID | None = None,
) -> Any:
    return MagicMock(
        id=RUN,
        organization_id=ORG,
        user_id=user_id,
        surface="web",
        status=status,
        paused_state={"tool_call_ids": {str(a): f"call-{a}" for a in parked_on}},
    )


def _decider(role: str = OrgRoleName.OWNER) -> AuthContext:
    return AuthContext(user_id=DECIDER, organization_id=ORG, role=role)


class _Patched:
    """Everything the continuation reaches for, patched; what happened recorded."""

    def __init__(self, *, run: Any | None = None, claimed: Any | None = None) -> None:
        self.run = run if run is not None else _run()
        self.claimed = claimed if claimed is not None else self.run
        self.decider: AuthContext | None = _decider()
        self.pending: list[Any] = []
        self.own_call = False
        self.past_own_call = False
        self.resume = AsyncMock()
        self.decider_for = AsyncMock(side_effect=lambda db, **kw: self.decider)
        self.sessions = 0

        @asynccontextmanager
        async def db_context() -> AsyncIterator[object]:
            self.sessions += 1
            yield object()

        runner = MagicMock()
        runner.return_value.resume = self.resume
        self.patches = [
            patch(f"{_MODULE}.get_db_context", new=db_context),
            patch(f"{_MODULE}.agent_run_repo.get_run", new=AsyncMock(return_value=self.run)),
            patch(
                f"{_MODULE}.agent_run_repo.claim_parked_run",
                new=AsyncMock(side_effect=lambda *a, **k: self.claimed),
            ),
            patch(
                f"{_MODULE}.agent_run_repo.list_approvals_for_run",
                new=AsyncMock(side_effect=lambda *a, **k: self.pending),
            ),
            patch(f"{_MODULE}.decider_context", new=self.decider_for),
            patch(
                f"{_MODULE}.holds_approved_own_call",
                new=AsyncMock(side_effect=lambda *a: self.own_call),
            ),
            patch(
                f"{_MODULE}.past_own_platform_call",
                new=AsyncMock(side_effect=lambda *a: self.past_own_call),
            ),
            patch(f"{_MODULE}.AgentRunnerService", new=runner),
        ]

    def __enter__(self) -> _Patched:
        for p in self.patches:
            p.start()
        return self

    def __exit__(self, *exc: object) -> None:
        for p in reversed(self.patches):
            p.stop()


async def _continue(*, impersonator: uuid.UUID | None = None) -> None:
    await continue_in_web_chat(
        organization_id=ORG,
        run_id=RUN,
        decider_user_id=DECIDER,
        impersonator_id=impersonator,
        approval_id=APPROVAL,
    )


async def test_the_run_is_continued_once_as_the_decider_on_a_session_of_its_own() -> None:
    with _Patched() as p:
        await _continue()
    assert p.sessions == 1
    p.resume.assert_awaited_once()
    ctx, run_id = p.resume.await_args.args
    assert run_id == RUN
    assert ctx.user_id == DECIDER
    assert p.decider_for.await_args.kwargs == {"organization_id": ORG, "user_id": DECIDER}


async def test_the_impersonator_who_decided_is_named_again_in_the_task() -> None:
    impersonator = uuid.uuid4()
    seen: list[uuid.UUID | None] = []
    with _Patched() as p:
        p.resume.side_effect = lambda *a: seen.append(current_impersonator())
        await _continue(impersonator=impersonator)
    set_impersonator(None)
    assert seen == [impersonator]


async def test_a_persons_own_approved_call_is_continued_as_them_whoever_decided_last() -> None:
    person = uuid.uuid4()
    with _Patched(run=_run(user_id=person)) as p:
        p.own_call = True
        await _continue(impersonator=uuid.uuid4())
    assert p.decider_for.await_args.kwargs["user_id"] == person
    assert current_impersonator() is None


@pytest.mark.parametrize(
    "run",
    [
        _run(status=RunStatus.RUNNING.value),
        _run(parked_on=(uuid.uuid4(),)),
        MagicMock(status=RunStatus.AWAITING_APPROVAL.value, paused_state=None),
    ],
    ids=["continued already", "parked again on other calls", "no park recorded"],
)
async def test_a_run_that_moved_on_is_left_alone(run: Any) -> None:
    with _Patched(run=run) as p:
        await _continue()
    p.resume.assert_not_awaited()
    p.decider_for.assert_not_awaited()


async def test_a_run_gone_by_the_time_it_is_read_is_left_alone() -> None:
    with _Patched() as p:
        p.patches[1].stop()
        with patch(f"{_MODULE}.agent_run_repo.get_run", new=AsyncMock(return_value=None)):
            await _continue()
        p.patches[1].start()
    p.resume.assert_not_awaited()


async def test_a_run_another_continuation_took_at_the_claim_is_left_alone() -> None:
    with _Patched(claimed=_run(status=RunStatus.RUNNING.value)) as p:
        await _continue()
    p.resume.assert_not_awaited()


async def test_a_run_parked_on_a_call_still_pending_is_not_continued() -> None:
    with _Patched() as p:
        p.pending = [MagicMock(status=ApprovalStatus.PENDING.value)]
        await _continue()
    p.resume.assert_not_awaited()


@pytest.mark.security
async def test_a_decider_who_left_the_organization_leaves_the_run_parked() -> None:
    with _Patched() as p:
        p.decider = None
        await _continue()
    p.resume.assert_not_awaited()


@pytest.mark.security
async def test_a_decider_who_may_no_longer_decide_leaves_the_run_parked() -> None:
    with _Patched() as p:
        p.decider = _decider(OrgRoleName.VIEWER)
        await _continue()
    p.resume.assert_not_awaited()


async def test_the_runs_own_person_continues_it_past_their_own_platform_call() -> None:
    with _Patched() as p:
        p.decider = _decider(OrgRoleName.VIEWER)
        p.past_own_call = True
        await _continue()
    p.resume.assert_awaited_once()


async def test_a_run_that_failed_while_continuing_is_left_as_the_runner_recorded_it(
    caplog: pytest.LogCaptureFixture,
) -> None:
    with _Patched() as p, caplog.at_level(logging.ERROR):
        p.resume.side_effect = RunExecutionError(message="The model failed")
        await _continue()
    assert "web_chat_continuation_failed" not in caplog.text


async def test_nothing_the_task_meets_is_raised(caplog: pytest.LogCaptureFixture) -> None:
    with _Patched() as p, caplog.at_level(logging.ERROR):
        p.resume.side_effect = BadRequestError(message="The run cannot be rebuilt")
        await _continue()
    assert "web_chat_continuation_failed" in caplog.text
