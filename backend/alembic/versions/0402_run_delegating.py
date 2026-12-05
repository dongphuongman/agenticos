"""A running run records which delegations it has open.

Revision ID: 0402_run_delegating
Revises: 0401_google_chat_channel
Create Date: 2026-12-05

A delegate's own `agent_runs` row is written when the delegating run ends, since
its cost is measured until then. So while a team lead waits on its architect,
nothing outside the chat that started the run said the architect was working,
and the Office showed it idle. The run's heartbeat now writes the open
delegations, `[{name, agent_id, since}]`, to `agent_runs.delegating`.

Nullable with no default and no backfill: a run that is not running has nothing
open. Downgrade drops the column; nothing else reads it.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0402_run_delegating"
down_revision: str | None = "0401_google_chat_channel"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "agent_runs",
        sa.Column("delegating", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("agent_runs", "delegating")
