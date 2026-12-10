"""Index the foreign keys retention deletes through, cover the budget sum, lz4 parked state.

**Foreign keys.** Deleting a row runs, for each foreign key that points at it,
a lookup of the referencing rows: a `SET NULL` or a cascade. Without an index
on the referencing column that lookup reads the whole child table, once per
deleted row. The retention sweeps delete conversations, runs, workflow runs,
documents and virtual-table outbox events in batches, so a sweep of a thousand
conversations read `agent_runs` a thousand times. These are the referencing
columns on tables that grow with use and had no index leading with them,
found by listing every unindexed foreign key into the tables retention deletes
from (and what those cascade to). Each is nullable and mostly null, so the
indexes are partial: a lookup by value implies `IS NOT NULL`, and the null rows
cost nothing. `agent_runs.conversation_id` also serves every read of a
conversation's runs, which scanned the table until now.

**The budget sum.** `ix_agent_runs_org_started` keeps its key and gains
`INCLUDE (cost_usd, agent_id, parent_run_id)`: the check before every model
request sums `cost_usd` over the month, filtered by those columns, and can now
answer from the index instead of fetching every run of the month from the heap.
Rebuilt rather than added beside, so there is still one index to maintain.

**lz4.** `agent_runs.paused_state` (a parked run's history, up to ~2 MiB) and
`conversations.summary_messages` are compressed with lz4 instead of pglz from
now on: several times faster to decompress for a similar size. Only values
written after this are affected; nothing is rewritten. Skipped on a server
built without lz4, where `default_toast_compression` does not offer it.

**Not `CONCURRENTLY`**, for the reason `0252_index_rag_parent_doc_id` gives: every
pending revision runs in one transaction. A build takes a `SHARE` lock, so
writes to the table being indexed wait until the upgrade commits.

Revision ID: 0414_nexa_run_indexes
Revises: 0413_merge_chat_embedding
Create Date: 2026-12-07
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0414_nexa_run_indexes"
down_revision: str | Sequence[str] | None = "0413_merge_chat_embedding"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_FOREIGN_KEYS: tuple[tuple[str, str], ...] = (
    ("agent_runs", "conversation_id"),
    ("sandbox_operations", "run_id"),
    ("tool_approvals", "mcp_app_tool_call_id"),
    ("channel_prompts", "approval_id"),
    ("channel_observations", "conversation_id"),
    ("workflow_runs", "reply_conversation_id"),
    ("workflow_runs", "retry_of_run_id"),
    ("workflow_runs", "causation_run_id"),
    ("workflow_files", "producing_node_run_id"),
    ("ingestion_spend", "rag_document_id"),
    ("table_trigger_admissions", "outbox_event_id"),
    ("table_trigger_admissions", "workflow_run_id"),
    ("routine_deliveries", "conversation_id"),
)

_COMPRESSED: tuple[tuple[str, str], ...] = (
    ("agent_runs", "paused_state"),
    ("conversations", "summary_messages"),
)


def _lz4_available() -> bool:
    return bool(
        op.get_bind()
        .execute(
            sa.text(
                "SELECT 'lz4' = ANY(enumvals) FROM pg_settings "
                "WHERE name = 'default_toast_compression'"
            )
        )
        .scalar()
    )


def _budget_index_covers() -> bool:
    """Whether `ix_agent_runs_org_started` already carries included columns."""
    definition = (
        op.get_bind()
        .execute(sa.text("SELECT pg_get_indexdef(CAST('ix_agent_runs_org_started' AS regclass))"))
        .scalar()
    )
    return " INCLUDE (" in str(definition)


def upgrade() -> None:
    # Upstream's `0418_retention_fk_indexes` builds the same indexes under the same
    # names on a branch that can run first on a fresh database, so every step here
    # leaves what that one built in place.
    for table, column in _FOREIGN_KEYS:
        op.create_index(
            f"ix_{table}_{column}",
            table,
            [column],
            postgresql_where=sa.text(f"{column} IS NOT NULL"),
            if_not_exists=True,
        )
    if not _budget_index_covers():
        op.drop_index("ix_agent_runs_org_started", table_name="agent_runs")
        op.create_index(
            "ix_agent_runs_org_started",
            "agent_runs",
            ["organization_id", "started_at"],
            postgresql_include=["cost_usd", "agent_id", "parent_run_id"],
        )
    if _lz4_available():
        for table, column in _COMPRESSED:
            op.execute(f"ALTER TABLE {table} ALTER COLUMN {column} SET COMPRESSION lz4")


def downgrade() -> None:
    for table, column in _COMPRESSED:
        op.execute(f"ALTER TABLE {table} ALTER COLUMN {column} SET COMPRESSION DEFAULT")
    op.drop_index("ix_agent_runs_org_started", table_name="agent_runs")
    op.create_index("ix_agent_runs_org_started", "agent_runs", ["organization_id", "started_at"])
    for table, column in reversed(_FOREIGN_KEYS):
        op.drop_index(f"ix_{table}_{column}", table_name=table, if_exists=True)
