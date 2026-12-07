"""The standup reads against Postgres: which runs they reach and which they refuse.

A delegate's own row, another organization's run and an unknown id must read
alike, and the board must hold only top-level runs still going or ended within a
day - claims about the rows a query lands on, so a mocked session cannot make them.
"""

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from app.core.exceptions import NotFoundError
from app.core.permissions import AuthContext, OrgRoleName
from app.db.models.agent import Agent
from app.db.models.agent_run import AgentRun, ToolApproval
from app.db.models.conversation import Conversation, Message, ToolCall
from app.db.models.organization import Organization
from app.db.models.user import User
from app.schemas.standup import StandupResync
from app.services.standup import StandupService

pytestmark = pytest.mark.anyio

NOW = datetime.now(UTC)


async def _org(db) -> tuple[Organization, User, Agent]:
    owner = User(
        id=uuid.uuid4(),
        email=f"{uuid.uuid4().hex}@example.com",
        hashed_password="x",
        is_active=True,
    )
    db.add(owner)
    await db.flush()
    organization = Organization(
        id=uuid.uuid4(),
        name="Acme",
        slug=f"acme-{uuid.uuid4().hex[:8]}",
        created_by_user_id=owner.id,
    )
    db.add(organization)
    await db.flush()
    agent = Agent(
        id=uuid.uuid4(),
        organization_id=organization.id,
        slug=f"clerk-{uuid.uuid4().hex[:8]}",
        name="Clerk",
        draft_spec={},
    )
    db.add(agent)
    await db.flush()
    return organization, owner, agent


async def _run(
    db, organization: Organization, agent: Agent, *, status: str, started: timedelta, **fields
) -> AgentRun:
    run = AgentRun(
        id=uuid.uuid4(),
        organization_id=organization.id,
        agent_id=agent.id,
        status=status,
        started_at=NOW - started,
        **fields,
    )
    db.add(run)
    await db.flush()
    return run


def _ctx(organization: Organization, owner: User) -> AuthContext:
    return AuthContext(
        user_id=owner.id, organization_id=organization.id, role=OrgRoleName.OPERATOR.value
    )


async def test_the_board_holds_top_level_runs_going_or_ended_within_a_day(db) -> None:
    organization, owner, agent = await _org(db)
    going = await _run(db, organization, agent, status="running", started=timedelta(minutes=1))
    parked = await _run(
        db, organization, agent, status="awaiting_approval", started=timedelta(minutes=2)
    )
    recent = await _run(
        db,
        organization,
        agent,
        status="completed",
        started=timedelta(hours=2),
        ended_at=NOW - timedelta(hours=1),
    )
    await _run(
        db,
        organization,
        agent,
        status="completed",
        started=timedelta(days=3),
        ended_at=NOW - timedelta(days=2),
    )
    await _run(
        db,
        organization,
        agent,
        status="running",
        started=timedelta(seconds=5),
        parent_run_id=going.id,
    )
    await _run(
        db, organization, agent, status="running", started=timedelta(seconds=4), is_test=True
    )
    db.add(
        ToolApproval(
            organization_id=organization.id,
            run_id=parked.id,
            agent_id=agent.id,
            tool_id="send_email",
        )
    )
    other, other_owner, other_agent = await _org(db)
    await _run(db, other, other_agent, status="running", started=timedelta(seconds=1))
    await db.flush()

    rows = await StandupService(db).board(_ctx(organization, owner), limit=50)

    assert [(r.id, r.state, r.ask) for r in rows] == [
        (str(going.id), "working", None),
        (str(parked.id), "blocked", "send_email"),
        (str(recent.id), "idle", None),
    ]
    assert len(await StandupService(db).board(_ctx(organization, owner), limit=1)) == 1


@pytest.mark.security
async def test_a_delegate_another_tenants_run_and_an_unknown_id_read_alike(db) -> None:
    organization, owner, agent = await _org(db)
    lead = await _run(db, organization, agent, status="completed", started=timedelta(minutes=3))
    delegate = await _run(
        db,
        organization,
        agent,
        status="completed",
        started=timedelta(minutes=2),
        parent_run_id=lead.id,
    )
    other, _, other_agent = await _org(db)
    foreign = await _run(db, other, other_agent, status="running", started=timedelta(minutes=1))
    service = StandupService(db)

    refusals = []
    for run_id in (delegate.id, foreign.id, uuid.uuid4()):
        with pytest.raises(NotFoundError) as refused:
            await service.session(_ctx(organization, owner), run_id, after=None, ep=None)
        refusals.append((refused.value.message, set(refused.value.details)))

    assert refusals == [("Run not found", {"run_id"})] * 3
    assert (await service.current(_ctx(organization, owner), foreign.id)).id == str(lead.id)
    assert (await service.current(_ctx(organization, owner), delegate.id)).id == str(lead.id)


async def test_current_prefers_the_run_asked_for_then_the_newest_going(db) -> None:
    organization, owner, agent = await _org(db)
    service = StandupService(db)
    assert (await service.current(_ctx(organization, owner), None)).id is None

    going = await _run(db, organization, agent, status="running", started=timedelta(hours=1))
    ended = await _run(
        db, organization, agent, status="completed", started=timedelta(minutes=1), ended_at=NOW
    )

    assert (await service.current(_ctx(organization, owner), None)).id == str(going.id)
    assert (await service.current(_ctx(organization, owner), ended.id)).id == str(ended.id)


async def test_a_session_reads_the_transcript_the_activity_and_the_delegate_rows(db) -> None:
    organization, owner, agent = await _org(db)
    conversation = Conversation(
        id=uuid.uuid4(), user_id=owner.id, organization_id=organization.id, title="Q3"
    )
    db.add(conversation)
    await db.flush()
    started = NOW - timedelta(minutes=5)
    activity = {
        "lead": [],
        "members": [
            {
                "key": "t1",
                "name": "Analyst",
                "agent_id": None,
                "since": started.isoformat(),
                "until": None,
                "steps": [],
            }
        ],
    }
    run = await _run(
        db,
        organization,
        agent,
        status="awaiting_approval",
        started=timedelta(minutes=5),
        conversation_id=conversation.id,
        activity=activity,
    )
    prompt = Message(
        id=uuid.uuid4(),
        conversation_id=conversation.id,
        run_id=run.id,
        role="user",
        content="Go",
        created_at=started,
    )
    answer = Message(
        id=uuid.uuid4(),
        conversation_id=conversation.id,
        run_id=run.id,
        role="assistant",
        content="",
        created_at=started + timedelta(seconds=1),
    )
    db.add_all([prompt, answer])
    await db.flush()
    db.add(
        ToolCall(
            message_id=answer.id,
            tool_call_id="c1",
            tool_name="read_file",
            args={"path": "a"},
            result="ok",
            status="completed",
            started_at=started + timedelta(seconds=1),
            completed_at=started + timedelta(seconds=2),
        )
    )
    db.add(
        ToolApproval(
            organization_id=organization.id, run_id=run.id, agent_id=agent.id, tool_id="send_email"
        )
    )
    child = await _run(
        db,
        organization,
        agent,
        status="completed",
        started=timedelta(minutes=4),
        parent_run_id=run.id,
        ended_at=NOW,
    )
    await db.flush()
    service = StandupService(db)

    session = await service.session(_ctx(organization, owner), run.id, after=None, ep=None)

    assert session.project == "Clerk" and session.ep == f"{run.id}:live"
    assert [a.id for a in session.agents] == ["main", "m-t1", f"c-{child.id}"]
    assert {e.k for e in session.events} >= {"lt:c1", "lr:c1", f"u:{prompt.id}"}
    assert any(e.text == "Waiting for approval: send_email" for e in session.events)
    assert isinstance(
        await service.session(_ctx(organization, owner), run.id, after=0, ep="stale"), StandupResync
    )
