"""`0419_nexa_starter_slug` moves the starter to `@agenticos` only where that is unambiguous."""

import importlib.util
from pathlib import Path

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import Connection, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

pytestmark = pytest.mark.anyio

_PATH = Path(__file__).parents[2] / "alembic/versions/0419_nexa_starter_slug.py"
_STARTER = '{"key": "general/agenticos"}'

# organization, agent, slug, shipped_template
_AGENTS = [
    # A: the starter at @nexa, nothing at @agenticos - moved.
    ("a", "a1", "nexa", _STARTER),
    ("a", "a2", "coder", None),
    # B: a second starter installed at @agenticos beside the first - both kept.
    ("b", "b1", "nexa", _STARTER),
    ("b", "b2", "agenticos", _STARTER),
    # C: somebody's own agent called Nexa, not installed from the template - kept.
    ("c", "c1", "nexa", None),
    # D: a starter installed before the rename - nothing to do.
    ("d", "d1", "agenticos", _STARTER),
    # E: the starter at @nexa and an unrelated agent holding @agenticos - both kept.
    ("e", "e1", "nexa", _STARTER),
    ("e", "e2", "agenticos", None),
]


def _migration():
    spec = importlib.util.spec_from_file_location("nexa_starter_slug_migration", _PATH)
    assert spec and spec.loader
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    return migration


def _tables(connection: Connection) -> None:
    """Temporary `agents` and `notifications`, which shadow the real ones for this transaction."""
    connection.execute(
        text(
            "CREATE TEMP TABLE agents (id text, organization_id text, slug text, "
            "shipped_template jsonb) ON COMMIT DROP"
        )
    )
    connection.execute(
        text("CREATE TEMP TABLE notifications (id int, render_context jsonb) ON COMMIT DROP")
    )
    for organization, agent, slug, shipped in _AGENTS:
        connection.execute(
            text("INSERT INTO agents VALUES (:id, :org, :slug, CAST(:shipped AS jsonb))"),
            {"id": agent, "org": organization, "slug": slug, "shipped": shipped},
        )
    connection.execute(
        text("""
        INSERT INTO notifications VALUES
        (1, '{"agent_id": "a1", "agent_slug": "nexa", "agent_name": "Nexa"}'),
        (2, '{"agent_id": "a2", "agent_slug": "coder"}'),
        (3, '{"agent_id": "c1", "agent_slug": "nexa"}'),
        (4, '{"agent_id": "b1", "agent_slug": "nexa"}'),
        (5, NULL)
    """)
    )


def _upgrade(connection: Connection) -> None:
    with Operations.context(MigrationContext.configure(connection)):
        _migration().upgrade()


async def test_only_an_unambiguous_starter_moves_and_a_conflict_is_named(
    db: AsyncSession, capsys: pytest.CaptureFixture[str]
) -> None:
    def migrate(session: Session) -> None:
        connection = session.connection()
        _tables(connection)
        _upgrade(connection)
        slugs = dict(connection.execute(text("SELECT id, slug FROM agents")).all())
        assert slugs == {
            "a1": "agenticos",
            "a2": "coder",
            "b1": "nexa",
            "b2": "agenticos",
            "c1": "nexa",
            "d1": "agenticos",
            "e1": "nexa",
            "e2": "agenticos",
        }
        faces = connection.execute(
            text("SELECT id, render_context FROM notifications ORDER BY id")
        ).all()
        assert [tuple(row) for row in faces] == [
            (1, {"agent_id": "a1", "agent_slug": "agenticos", "agent_name": "Nexa"}),
            (2, {"agent_id": "a2", "agent_slug": "coder"}),
            (3, {"agent_id": "c1", "agent_slug": "nexa"}),
            (4, {"agent_id": "b1", "agent_slug": "nexa"}),
            (5, None),
        ]

    await db.run_sync(migrate)

    notices = [line for line in capsys.readouterr().out.splitlines() if "NOTICE" in line]
    assert len(notices) == 2
    assert "organization b " in notices[0] and "organization e " in notices[1]
