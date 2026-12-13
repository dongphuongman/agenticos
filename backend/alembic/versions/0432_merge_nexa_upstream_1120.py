"""Join Nexa's line with upstream's 0429-0431 without rewriting either history.

Nexa's line ends at 0429_merge_nexa_upstream_1118, and upstream's continues from
0428_workflow_input_notices, an ancestor of that merge. Upstream's
0429_document_parser_readers, 0430_app_task_conversation and
0431_node_attempt_stand_in add columns, constraints and an index on service
connections, organizations, chat files, app tasks and workflow attempts. None of
them touches what Nexa's own revisions changed, so the two lines apply in either
order.
"""

revision: str = "0432_merge_nexa_upstream_1120"
down_revision: tuple[str, str] = ("0429_merge_nexa_upstream_1118", "0431_node_attempt_stand_in")
branch_labels: None = None
depends_on: None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
