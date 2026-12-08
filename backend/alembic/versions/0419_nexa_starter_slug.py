"""Give the starter installed under the deployment's name back its `@agenticos` handle.

Nexa installs the starter agent (`general/agenticos`) under the deployment's own
name, and until this release the handle was derived from that name, so every
organization created since then got a starter at `@nexa`. Proactive work, the
nightly sweep and bootstrap look the starter up by the fixed handle `agenticos`,
so they treated it as missing - and bootstrap or the shipped-agent refresh may
have installed a second starter at `@agenticos` beside it. Installs now keep the
template's slug; this moves the starters already installed.

**A starter is identified by provenance, not by its handle.** `install_template`
records `shipped_template = {"key": "general/agenticos", ...}` on the starter
(since 0284_shipped_agent_defaults, long before the starter took the deployment's
name), and `agent_repo.get_shipped_starter` finds it the same way. Matching on
`slug = 'nexa'` alone would also catch an agent somebody built and called Nexa.

Per organization:

* Exactly one starter at `nexa` and nothing at `agenticos`: the slug becomes
  `agenticos`. `uq_agent_org_slug` makes "exactly one" the only case there is.
* Something already at `agenticos` - a second starter, or anybody's agent: both
  are left as they are and the organization is named in the output. Which one to
  keep, archive or rename is a decision about people's conversations and
  channels, not one a migration can make.

Everything that points at an agent - delegation pins, channel exposures and
bindings, routines, grants, workflows, conversations - holds its id, so moving
the slug moves them with it. The one stored copy of the handle is the face a
notification keeps in `render_context.agent_slug`; it is rewritten for the
moved agents so the inbox shows the current handle. Free text that says
`@nexa` - a message, an instruction - is history, and is left alone.

The downgrade does nothing: the starters cannot be told apart afterwards from
ones that were always `agenticos`, and the code before this release reads
either handle.
"""

import sqlalchemy as sa

from alembic import op

revision: str = "0419_nexa_starter_slug"
down_revision: str = "0418_merge_nexa_upstream_1113"
branch_labels: None = None
depends_on: None = None

STARTER_KEY = "general/agenticos"
OLD_SLUG = "nexa"
NEW_SLUG = "agenticos"


def upgrade() -> None:
    conn = op.get_bind()
    rows = conn.execute(
        sa.text(
            """
            SELECT organization_id,
                   (array_agg(id) FILTER (
                       WHERE slug = :old AND shipped_template ->> 'key' = :key
                   ))[1] AS starter_id,
                   bool_or(slug = :new) AS taken
            FROM agents
            GROUP BY organization_id
            HAVING bool_or(slug = :old AND shipped_template ->> 'key' = :key)
            ORDER BY organization_id
            """
        ),
        {"old": OLD_SLUG, "new": NEW_SLUG, "key": STARTER_KEY},
    ).all()

    for organization_id, starter_id, taken in rows:
        if taken:
            print(  # noqa: T201 - alembic's own output is how a migration talks
                f"NOTICE: organization {organization_id} has its starter {starter_id} at "
                f"@{OLD_SLUG} and another agent already at @{NEW_SLUG}; both were left "
                "unchanged. Keep one as the starter and archive or rename the other."
            )
            continue
        conn.execute(
            sa.text("UPDATE agents SET slug = :new WHERE id = :id"),
            {"new": NEW_SLUG, "id": starter_id},
        )
        conn.execute(
            sa.text(
                """
                UPDATE notifications
                SET render_context = jsonb_set(render_context, '{agent_slug}', to_jsonb(CAST(:new AS text)))
                WHERE render_context ->> 'agent_id' = :id
                  AND render_context ->> 'agent_slug' = :old
                """
            ),
            {"new": NEW_SLUG, "old": OLD_SLUG, "id": str(starter_id)},
        )


def downgrade() -> None:
    pass
