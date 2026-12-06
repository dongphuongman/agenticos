"""Upstream's join of the embedding-price and Google Chat histories, as a no-op.

Upstream published `0400_embedding_endpoint_price` and `0401_google_chat_channel`
after `0412_mention_notifications` and joined them here. Nexa applied the same
two revisions, with the same DDL and ids, after `0399_account_sessions`, and
`0413_merge_nexa_upstream` already joins that line with upstream's `0412`. So
this revision follows Nexa's join and changes nothing; it exists so upstream's
later migrations, written against this id, still find their parent.
"""

revision: str = "0413_merge_chat_embedding"
down_revision: str | None = "0413_merge_nexa_upstream"
branch_labels: tuple[str, ...] | None = None
depends_on: tuple[str, ...] | None = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
