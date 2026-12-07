"""The standup page's API: runs as a board, the run to follow, and a run's timeline.

The console serves a vendored agent-standup page and proxies its
`/standup-api/<x>` requests here verbatim, so these answers are that page's
wire format rather than this API's usual shapes. Each route is gated on
`runs:view` and reads the caller's organization only; a run of another
organization, a delegate's own row and an unknown id answer the same 404.
"""

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.deps import Auth, StandupSvc, require
from app.core.permissions import Perm
from app.schemas.standup import StandupBoardRow, StandupCurrent, StandupResync, StandupSession

router = APIRouter()


@router.get(
    "/board",
    response_model=list[StandupBoardRow],
    response_model_exclude_none=True,
    dependencies=[Depends(require(Perm.RUNS_VIEW))],
)
async def standup_board(
    service: StandupSvc, ctx: Auth, limit: int = Query(50, ge=1, le=100)
) -> Any:
    """Top-level runs still going or ended in the last day, newest first, as board cards."""
    return await service.board(ctx, limit=limit)


@router.get(
    "/current", response_model=StandupCurrent, dependencies=[Depends(require(Perm.RUNS_VIEW))]
)
async def standup_current(
    service: StandupSvc,
    ctx: Auth,
    id: UUID | None = None,  # noqa: A002 - the page's parameter name
    pid: UUID | None = Query(None, description="The run picked by hand, as the page names it"),
) -> Any:
    """The run the call follows: `id` (or `pid`) when it is the organization's, else the
    newest going, else the newest; `id` is null when the organization has no run."""
    return await service.current(ctx, id or pid)


@router.get(
    "/session",
    response_model=StandupSession | StandupResync,
    response_model_exclude_none=True,
    dependencies=[Depends(require(Perm.RUNS_VIEW))],
)
async def standup_session(
    service: StandupSvc,
    ctx: Auth,
    id: UUID,  # noqa: A002 - the page's parameter name
    after: int | None = None,
    ep: str | None = Query(None, max_length=128),
) -> Any:
    """One run's timeline. Without `after` the whole of it; with `after` and the `ep` it
    was read under, no events when nothing is new, every event when something is (the
    page merges by key), and `{"resync": true}` when `ep` names another feed."""
    return await service.session(ctx, id, after=after, ep=ep)
