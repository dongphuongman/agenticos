"""What the `/standup` routes put on the wire, and who they refuse.

The mapping is proven in `tests/test_standup.py` and the tenant bounds against
Postgres in `tests/integration/test_standup_access.py`. Here: each route is gated
on `runs:view`, a refused run is the service's 404, and the answer carries the
page's own field names - camel case, absent rather than null.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.api import deps
from app.core.exceptions import NotFoundError
from app.core.permissions import AuthContext, OrgRoleName
from app.main import app
from app.schemas.standup import (
    StandupAgent,
    StandupBoardRow,
    StandupCost,
    StandupCurrent,
    StandupEvent,
    StandupResync,
    StandupSession,
)

pytestmark = pytest.mark.anyio


@asynccontextmanager
async def _client(
    service: MagicMock, role: OrgRoleName = OrgRoleName.OPERATOR
) -> AsyncIterator[AsyncClient]:
    context = AuthContext(user_id=uuid4(), organization_id=uuid4(), role=role.value)
    app.dependency_overrides[deps.get_auth_context] = lambda: context
    app.dependency_overrides[deps.get_standup_service] = lambda: service
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            yield client
    finally:
        app.dependency_overrides.clear()


@pytest.mark.security
@pytest.mark.parametrize("path", ["/board", "/current", f"/session?id={uuid4()}"])
async def test_a_member_without_runs_view_is_refused(path: str) -> None:
    service = MagicMock()
    async with _client(service, OrgRoleName.MEMBER) as client:
        response = await client.get(f"/api/v1/standup{path}")

    assert response.status_code == 403
    assert service.method_calls == []


async def test_the_board_answers_the_pages_field_names() -> None:
    row = StandupBoardRow(
        proj="nexa",
        id="r",
        title="Clerk",
        mtime=2,
        state="working",
        tool="grep",
        age_ms=1,
        sub_active=1,
        sub_total=2,
        asked=1,
        since=1,
    )
    service = MagicMock(board=AsyncMock(return_value=[row]))
    async with _client(service) as client:
        response = await client.get("/api/v1/standup/board?limit=7")

    assert response.status_code == 200
    assert response.json() == [
        {
            "proj": "nexa",
            "id": "r",
            "title": "Clerk",
            "mtime": 2,
            "state": "working",
            "tool": "grep",
            "ageMs": 1,
            "subActive": 1,
            "subTotal": 2,
            "asked": 1,
            "since": 1,
        }
    ]
    assert service.board.await_args.kwargs == {"limit": 7}


async def test_the_board_limit_is_bounded() -> None:
    async with _client(MagicMock()) as client:
        response = await client.get("/api/v1/standup/board?limit=101")

    assert response.status_code == 422


async def test_current_takes_the_run_the_page_picked() -> None:
    picked = uuid4()
    service = MagicMock(current=AsyncMock(return_value=StandupCurrent(proj="nexa", id=None)))
    async with _client(service) as client:
        response = await client.get(f"/api/v1/standup/current?proj=nexa&pid={picked}")

    assert response.json() == {"proj": "nexa", "id": None}
    assert service.current.await_args.args[1] == picked


async def test_a_session_answers_the_timeline_envelope() -> None:
    run_id = uuid4()
    session = StandupSession(
        id=str(run_id),
        proj="nexa",
        project="Clerk",
        agents=[StandupAgent(id="main", role="Lead", type="main", name="Clerk")],
        events=[StandupEvent(k="u:1", ts=5, agent="user", kind="user", text="hi")],
        ep=f"{run_id}:live",
        seq=1,
        duration_ms=0,
        cost=StandupCost(usd=0.5, final=False),
    )
    service = MagicMock(session=AsyncMock(return_value=session))
    async with _client(service) as client:
        response = await client.get(f"/api/v1/standup/session?id={run_id}&after=0&ep={run_id}:live")

    body = response.json()
    assert (
        body["durationMs"] == 0
        and body["seq"] == 1
        and body["cost"] == {"usd": 0.5, "final": False}
    )
    assert body["agents"] == [{"id": "main", "role": "Lead", "type": "main", "name": "Clerk"}]
    assert body["events"] == [
        {"k": "u:1", "ts": 5, "t": 0, "agent": "user", "kind": "user", "text": "hi"}
    ]
    assert service.session.await_args.kwargs == {"after": 0, "ep": f"{run_id}:live"}


async def test_a_stale_position_answers_resync() -> None:
    service = MagicMock(session=AsyncMock(return_value=StandupResync()))
    async with _client(service) as client:
        response = await client.get(f"/api/v1/standup/session?id={uuid4()}&after=3&ep=x")

    assert response.json() == {"resync": True}


@pytest.mark.security
async def test_a_run_the_service_cannot_find_is_a_404() -> None:
    run_id = uuid4()
    service = MagicMock(
        session=AsyncMock(
            side_effect=NotFoundError(message="Run not found", details={"run_id": str(run_id)})
        )
    )
    async with _client(service) as client:
        response = await client.get(f"/api/v1/standup/session?id={run_id}")

    assert response.status_code == 404
