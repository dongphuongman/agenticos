"""A run records every step its agent and each delegate took.

Revision ID: 0415_nexa_run_activity
Revises: 0414_nexa_run_indexes
Create Date: 2026-12-07

Nexa Standup draws a run as a call: the lead, each delegate, and what each is doing.
The transcript is written when the run ends and holds the lead's steps only; a
delegate's steps were recorded nowhere. The run's heartbeat now writes
`agent_runs.activity` - `{lead: [step], members: [{key, name, agent_id, since,
until, steps}]}`, bounded per run - while the run works and once more when its
model work ends.

Nullable with no default and no backfill: a run from before this has no steps to
show beyond its transcript. Downgrade drops the column; only Nexa Standup reads it.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0415_nexa_run_activity"
down_revision: str | None = "0414_nexa_run_indexes"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "agent_runs",
        sa.Column("activity", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("agent_runs", "activity")
