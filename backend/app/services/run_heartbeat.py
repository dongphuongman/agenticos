"""A running run's sign of life, so a dead process's runs end in minutes.

A run's row is committed `running` before its model is called, and only the
process executing it ever finishes it. When that process dies - a deploy, an
OOM, a restart mid-turn - nothing says so, and the stale-run sweep used to wait
six hours before ending the row, while the chat said "Working" over a turn
nothing was answering. While its model works the executing process stamps the
row every few seconds, so the sweep can end a run that went quiet after a
couple of minutes (`RunReaperService`).

Each run beats for itself, from inside the process executing it, rather than
one loop per process over a registry: a worker executes jobs in child
processes, which a registry in the parent never sees.
"""

import asyncio
import contextlib
import logging
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from typing import cast
from uuid import UUID

from app.agents import live_delegations
from app.agents.live_delegations import LiveDelegations, RunActivity
from app.core import run_progress
from app.core.config import settings
from app.core.run_progress import RunProgress
from app.db.session import get_db_context
from app.repositories import agent_run_repo

logger = logging.getLogger(__name__)

_STEP_WRITE_GAP_SECONDS = 1.0
"""The shortest time between two stamps, however quickly the run changes tool."""


async def _beat(run_id: UUID, every: float, progress: RunProgress, live: LiveDelegations) -> None:
    # A change of step wakes the beat early, so the step a watcher sees is the
    # one running now rather than one up to a beat old; the pause after every
    # write keeps a burst of quick tool calls to one write per pause.
    pause = min(_STEP_WRITE_GAP_SECONDS, every)
    while True:
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(progress.changed.wait(), timeout=every)
        progress.changed.clear()
        # A beat that fails is logged and the next one tried: the run itself is
        # fine, and ending it over a dropped connection would be the sweep's
        # mistake made early. Missing beats long enough is what the sweep is for.
        try:
            async with get_db_context() as db:
                await agent_run_repo.beat_run(
                    db,
                    run_id=run_id,
                    at=datetime.now(UTC),
                    delegating=live.snapshot(),
                    activity=live.activity(),
                    step=progress.step,
                    step_at=progress.since,
                )
        except Exception:
            logger.exception("run_heartbeat_failed", extra={"run_id": str(run_id)})
        await asyncio.sleep(pause)


@contextlib.asynccontextmanager
async def run_heartbeat(run_id: UUID) -> AsyncGenerator[None]:
    """Stamp `run_id` as alive every `RUN_HEARTBEAT_SECONDS` until the block ends.

    Each stamp also writes the tool the run is executing (`app.core.run_progress`),
    and a change of tool stamps at once rather than at the next beat.

    Its own session per beat, never the run's: the run holds no connection
    while its model works (#12), and a beat must not open a transaction on the
    session the run's terminal write commits.

    Each beat also writes which delegations the run has open
    (`app.agents.live_delegations`), so a delegate shows as working while its
    own row does not exist yet, and the run's activity - every step its agent
    and each delegate took - which is written once more when the block ends
    and starts from what an earlier leg of the run recorded. The registry is
    opened here because this block encloses the whole of the run's model work,
    delegations included.
    """
    with live_delegations.tracking() as live, run_progress.tracking(run_id) as progress:
        await _carry_earlier_activity(run_id, live)
        beating = asyncio.create_task(
            _beat(run_id, settings.RUN_HEARTBEAT_SECONDS, progress, live),
            name=f"run-heartbeat:{run_id}",
        )
        try:
            yield
        finally:
            beating.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await beating
            await _write_last_activity(run_id, live)


async def _carry_earlier_activity(run_id: UUID, live: LiveDelegations) -> None:
    """Start from what an earlier leg recorded: a resumed run keeps its first steps."""
    try:
        async with get_db_context() as db:
            live.resume(cast("RunActivity | None", await agent_run_repo.get_activity(db, run_id)))
    except Exception:
        logger.exception("run_activity_read_failed", extra={"run_id": str(run_id)})


async def _write_last_activity(run_id: UUID, live: LiveDelegations) -> None:
    """The steps since the last beat, written once the model work is over.

    This runs on the way out of a cancelled run too, and the steps that led up to
    a cancellation are the ones a reader wants. A failed write is logged: the
    activity is a view of the run, never a reason to fail it.
    """
    try:
        async with get_db_context() as db:
            await agent_run_repo.record_activity(db, run_id=run_id, activity=live.activity())
    except Exception:
        logger.exception("run_activity_write_failed", extra={"run_id": str(run_id)})
