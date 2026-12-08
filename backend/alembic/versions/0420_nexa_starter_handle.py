"""Give the starter the handle its deployment's name derives, `@nexa` on Nexa.

0419_nexa_starter_slug moved every starter to `@agenticos`, because proactive
work, the nightly sweep and bootstrap looked the starter up by that fixed handle.
Those lookups now find the starter by the template it was installed from, so the
handle is free to follow the deployment's name - which is what people type.
This moves the starters back.

**The starter is identified by provenance**: `shipped_template ->> 'key' =
'general/agenticos'`, which `install_template` records and
`agent_repo.get_shipped_starter` reads. An agent somebody else created at
`@agenticos` is never touched.

**The handle is the deployment's name** under Admin -> Settings -> Identity
(`deployment_settings.app_name`), derived as `agent_registry.slugify` derives it;
the rules are repeated below rather than imported, so this revision keeps its
meaning when the application's code moves on. A deployment that set no name, or
whose name derives `agenticos`, has nothing to move.

Per organization, a starter at `@agenticos`:

* moves to the name's handle when no agent holds it, and the handle a
  notification keeps in `render_context.agent_slug` for that starter follows;
* stays where it is when another agent holds that handle - somebody's own agent,
  or a second starter installed beside the first - and the organization is
  named in a `NOTICE:` line, so an operator can decide which agent people mean.

Everything else that points at an agent holds its id. The downgrade does
nothing: the code before this release finds the starter by either handle.
"""

import re

import sqlalchemy as sa

from alembic import op

revision: str = "0420_nexa_starter_handle"
down_revision: str = "0419_nexa_starter_slug"
branch_labels: None = None
depends_on: None = None

STARTER_KEY = "general/agenticos"
TEMPLATE_SLUG = "agenticos"

# `agent_registry.slugify` as of this revision.
_SLUG_ALLOWED = re.compile(r"[^a-z0-9-]+")
_SLUG_TRIM = re.compile(r"-{2,}")
_ROOM_HANDLES = frozenset({"channel", "all", "here", "everyone"})


def _slugify(name: str) -> str:
    slug = _SLUG_ALLOWED.sub("-", name.strip().lower())
    slug = _SLUG_TRIM.sub("-", slug).strip("-")
    slug = slug[:64] or "agent"
    return f"{slug}-agent" if slug in _ROOM_HANDLES else slug


def upgrade() -> None:
    conn = op.get_bind()
    name = conn.execute(
        sa.text("SELECT app_name FROM deployment_settings WHERE app_name <> '' LIMIT 1")
    ).scalar()
    if not name or not name.strip():
        return
    handle = _slugify(name)
    if handle == TEMPLATE_SLUG:
        return

    rows = conn.execute(
        sa.text(
            """
            SELECT starter.organization_id, starter.id,
                   EXISTS (
                       SELECT 1 FROM agents other
                       WHERE other.organization_id = starter.organization_id
                         AND other.slug = :handle
                   ) AS taken
            FROM agents starter
            WHERE starter.slug = :template_slug
              AND starter.shipped_template ->> 'key' = :key
            ORDER BY starter.organization_id
            """
        ),
        {"handle": handle, "template_slug": TEMPLATE_SLUG, "key": STARTER_KEY},
    ).all()

    for organization_id, starter_id, taken in rows:
        if taken:
            print(  # noqa: T201 - alembic's own output is how a migration talks
                f"NOTICE: organization {organization_id} has its starter {starter_id} at "
                f"@{TEMPLATE_SLUG} and another agent already at @{handle}; both were left "
                "unchanged. Decide which agent people mean by that handle."
            )
            continue
        conn.execute(
            sa.text("UPDATE agents SET slug = :handle WHERE id = :id"),
            {"handle": handle, "id": starter_id},
        )
        conn.execute(
            sa.text(
                """
                UPDATE notifications
                SET render_context = jsonb_set(
                    render_context, '{agent_slug}', to_jsonb(CAST(:handle AS text))
                )
                WHERE render_context ->> 'agent_id' = :id
                  AND render_context ->> 'agent_slug' = :old
                """
            ),
            {"handle": handle, "old": TEMPLATE_SLUG, "id": str(starter_id)},
        )


def downgrade() -> None:
    pass
