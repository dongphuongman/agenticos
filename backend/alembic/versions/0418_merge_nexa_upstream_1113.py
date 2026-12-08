"""Join Nexa's 0414-0415 and upstream's 0414-0417 without rewriting either history.

Both lines start at 0413_merge_chat_embedding. Nexa's deployment has already run
0414_nexa_run_indexes and 0415_nexa_run_activity (indexes and `agent_runs.activity`);
upstream's 0414_merge_native_channels, 0415_app_tasks, 0416_routine_access_review and
0417_member_setup touch other tables, so they apply in either order.
"""

revision: str = "0418_merge_nexa_upstream_1113"
down_revision: tuple[str, str] = ("0415_nexa_run_activity", "0417_member_setup")
branch_labels: None = None
depends_on: None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
