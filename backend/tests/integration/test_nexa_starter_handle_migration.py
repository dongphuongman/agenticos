"""`0420_nexa_starter_handle` gives the starter its deployment's handle where that is free."""

import importlib.util
from pathlib import Path

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import Connection, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

pytestmark = pytest.mark.anyio

_PATH = Path(__file__).parents[2] / "alembic/versions/0420_nexa_starter_handle.py"
_STARTER = '{"key": "general/agenticos"}'

# organization, agent, slug, shipped_template
_AGENTS = [
    # A: the starter 0419 moved to @agenticos - moves to @nexa.
    ("a", "a1", "agenticos", _STARTER),
    ("a", "a2", "coder", None),
    # B: the starter at @agenticos and a second starter at @nexa - both kept.
    ("b", "b1", "agenticos", _STARTER),
    ("b", "b2", "nexa", _STARTER),
    # C: somebody's own agent at @agenticos, not installed from the template - kept.
    ("c", "c1", "agenticos", None),
    # D: the starter already at @nexa - nothing to do.
    ("d", "d1", "nexa", _STARTER),
    # E: the starter at @agenticos and somebody's own @nexa - both kept.
    ("e", "e1", "agenticos", _STARTER),
    ("e", "e2", "nexa", None),
]


def _migration():
    spec = importlib.util.spec_from_file_location("nexa_starter_handle_migration", _PATH)
    assert spec and spec.loader
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    return migration


def _tables(connection: Connection, *, app_name: str | None) -> None:
    """Temporary tables, which shadow the real ones for this transaction."""
    connection.execute(
        text(
            "CREATE TEMP TABLE agents (id text, organization_id text, slug text, "
            "shipped_template jsonb) ON COMMIT DROP"
        )
    )
    connection.execute(
        text("CREATE TEMP TABLE notifications (id int, render_context jsonb) ON COMMIT DROP")
    )
    connection.execute(text("CREATE TEMP TABLE deployment_settings (app_name text) ON COMMIT DROP"))
    connection.execute(text("INSERT INTO deployment_settings VALUES (:name)"), {"name": app_name})
    for organization, agent, slug, shipped in _AGENTS:
        connection.execute(
            text("INSERT INTO agents VALUES (:id, :org, :slug, CAST(:shipped AS jsonb))"),
            {"id": agent, "org": organization, "slug": slug, "shipped": shipped},
        )
    connection.execute(
        text("""
        INSERT INTO notifications VALUES
        (1, '{"agent_id": "a1", "agent_slug": "agenticos", "agent_name": "Nexa"}'),
        (2, '{"agent_id": "a2", "agent_slug": "coder"}'),
        (3, '{"agent_id": "c1", "agent_slug": "agenticos"}'),
        (4, '{"agent_id": "b1", "agent_slug": "agenticos"}'),
        (5, NULL)
    """)
    )


def _upgrade(connection: Connection) -> None:
    with Operations.context(MigrationContext.configure(connection)):
        _migration().upgrade()


def _slugs(connection: Connection) -> dict[str, str]:
    return {row.id: row.slug for row in connection.execute(text("SELECT id, slug FROM agents"))}


async def test_the_starter_takes_the_names_handle_only_where_it_is_free(
    db: AsyncSession, capsys: pytest.CaptureFixture[str]
) -> None:
    def migrate(session: Session) -> None:
        connection = session.connection()
        _tables(connection, app_name="Nexa")
        _upgrade(connection)
        assert _slugs(connection) == {
            "a1": "nexa",
            "a2": "coder",
            "b1": "agenticos",
            "b2": "nexa",
            "c1": "agenticos",
            "d1": "nexa",
            "e1": "agenticos",
            "e2": "nexa",
        }
        faces = connection.execute(
            text("SELECT id, render_context FROM notifications ORDER BY id")
        ).all()
        assert [tuple(row) for row in faces] == [
            (1, {"agent_id": "a1", "agent_slug": "nexa", "agent_name": "Nexa"}),
            (2, {"agent_id": "a2", "agent_slug": "coder"}),
            (3, {"agent_id": "c1", "agent_slug": "agenticos"}),
            (4, {"agent_id": "b1", "agent_slug": "agenticos"}),
            (5, None),
        ]

    await db.run_sync(migrate)

    notices = [line for line in capsys.readouterr().out.splitlines() if "NOTICE" in line]
    assert len(notices) == 2
    assert "organization b " in notices[0] and "organization e " in notices[1]


@pytest.mark.parametrize("app_name", [None, "", "AgenticOS"])
async def test_a_deployment_without_its_own_name_has_nothing_to_move(
    db: AsyncSession, app_name: str | None
) -> None:
    def migrate(session: Session) -> None:
        connection = session.connection()
        _tables(connection, app_name=app_name)
        before = _slugs(connection)
        _upgrade(connection)
        assert _slugs(connection) == before

    await db.run_sync(migrate)


def test_the_handle_is_derived_as_the_registry_derives_it() -> None:
    from app.services.agent_registry import slugify

    migration = _migration()
    for name in ("Nexa", "  Acme AI ", "Ünïcode -- Name", "Everyone", "", "x" * 80):
        assert migration._slugify(name) == slugify(name)
