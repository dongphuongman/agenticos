"""Join Nexa's 0400-0402 and upstream's 0400-0412 without rewriting either history.

Both lines start at 0399_account_sessions. Nexa's deployment has already run
0400_embedding_endpoint_price, 0401_google_chat_channel and 0402_run_delegating;
upstream's chain touches other tables and constraints, so they apply in either order.
"""

revision: str = "0413_merge_nexa_upstream"
down_revision: tuple[str, str] = ("0402_run_delegating", "0412_mention_notifications")
branch_labels: None = None
depends_on: None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
