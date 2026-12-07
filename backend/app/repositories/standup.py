"""The reads behind the standup view: top-level runs with their agent's name and live activity."""

from collections.abc import Collection, Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import Select, case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import undefer

from app.db.models.agent import Agent
from app.db.models.agent_run import AgentRun, ApprovalStatus, ToolApproval


def _named_runs(organization_id: UUID) -> Select[AgentRun, str]:
    return (
        select(AgentRun, Agent.name)
        .join(Agent, Agent.id == AgentRun.agent_id)
        .where(AgentRun.organization_id == organization_id)
        .options(undefer(AgentRun.activity))
    )


# A run parked before it started has no `started_at`; its row's creation stands in.
_STARTED = func.coalesce(AgentRun.started_at, AgentRun.created_at)


async def board_runs(
    db: AsyncSession,
    *,
    organization_id: UUID,
    active: Collection[str],
    ended_since: datetime,
    limit: int,
) -> list[tuple[AgentRun, str]]:
    """Top-level runs still going, or ended since `ended_since`, newest first, with the agent's name."""
    query = (
        _named_runs(organization_id)
        .where(
            AgentRun.parent_run_id.is_(None),
            AgentRun.is_test.is_(False),
            or_(AgentRun.status.in_(list(active)), AgentRun.ended_at >= ended_since),
        )
        .order_by(_STARTED.desc())
        .limit(limit)
    )
    result = await db.execute(query)
    return [(run, name) for run, name in result.all()]


async def top_level_run(
    db: AsyncSession, *, organization_id: UUID, run_id: UUID
) -> tuple[AgentRun, str] | None:
    """One top-level run of the organization with its agent's name; a delegate's row reads as absent."""
    query = _named_runs(organization_id).where(
        AgentRun.id == run_id, AgentRun.parent_run_id.is_(None)
    )
    row = (await db.execute(query)).one_or_none()
    return None if row is None else (row[0], row[1])


async def latest_top_level_run_id(
    db: AsyncSession, *, organization_id: UUID, active: Collection[str]
) -> UUID | None:
    """The newest top-level run still going, else the newest one at all."""
    going = case((AgentRun.status.in_(list(active)), 0), else_=1)
    query = (
        select(AgentRun.id)
        .where(
            AgentRun.organization_id == organization_id,
            AgentRun.parent_run_id.is_(None),
            AgentRun.is_test.is_(False),
        )
        .order_by(going, _STARTED.desc())
        .limit(1)
    )
    return (await db.execute(query)).scalar_one_or_none()


async def child_runs(
    db: AsyncSession, *, organization_id: UUID, parent_run_id: UUID
) -> list[tuple[AgentRun, str]]:
    """The delegate rows a run wrote when it ended, oldest first, with each agent's name."""
    query = (
        select(AgentRun, Agent.name)
        .join(Agent, Agent.id == AgentRun.agent_id)
        .where(
            AgentRun.organization_id == organization_id,
            AgentRun.parent_run_id == parent_run_id,
        )
        .order_by(_STARTED.asc())
    )
    result = await db.execute(query)
    return [(run, name) for run, name in result.all()]


async def pending_approvals(
    db: AsyncSession, *, organization_id: UUID, run_ids: Sequence[UUID]
) -> list[ToolApproval]:
    """The pending approvals of these runs, oldest first."""
    if not run_ids:
        return []
    query = (
        select(ToolApproval)
        .where(
            ToolApproval.organization_id == organization_id,
            ToolApproval.run_id.in_(list(run_ids)),
            ToolApproval.status == ApprovalStatus.PENDING.value,
        )
        .order_by(ToolApproval.created_at.asc())
    )
    return list((await db.execute(query)).scalars().all())
