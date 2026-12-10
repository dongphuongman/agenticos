"""Join Nexa's 0419-0420 and upstream's 0418-0428 without rewriting either history.

Nexa's line continues from 0418_merge_nexa_upstream_1113 and upstream's from
0417_member_setup, an ancestor of that merge. Nexa's deployment has already run
0419_nexa_starter_slug and 0420_nexa_starter_handle, which move starter agents'
handles. Upstream's 0418_retention_fk_indexes through 0428_workflow_input_notices
touch indexes, run progress, routines, RAG documents, content reports and workflow
notices, so the two lines apply in either order. 0418_retention_fk_indexes drops and
rebuilds the indexes 0414_nexa_run_indexes created under the same names.
"""

revision: str = "0429_merge_nexa_upstream_1118"
down_revision: tuple[str, str] = ("0420_nexa_starter_handle", "0428_workflow_input_notices")
branch_labels: None = None
depends_on: None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
