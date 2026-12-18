"""conversation.chat gains `archived_at` (#162).

Archiving hides a chat from the active list without deleting anything: `archived_at` is set, the
row stays the user's, and restore clears it again. Deletion stays `deleted_at` (soft, purged by
retention); an archived chat is never purged early. The archived tab lists by `archived_at DESC`
through a partial index; the active listing keeps using `chat_recents` and filters the column.
"""

from __future__ import annotations

from alembic import op

revision: str = "0025_chat_archive"
down_revision: str | None = "0023_gateway_request_message_id"
branch_labels: str | None = None
depends_on: str | None = None

UPGRADE = """
ALTER TABLE conversation.chat ADD COLUMN archived_at timestamptz;
CREATE INDEX chat_archived ON conversation.chat (user_id, archived_at DESC)
    WHERE archived_at IS NOT NULL AND deleted_at IS NULL;
GRANT UPDATE (archived_at) ON conversation.chat TO utinix_api;
"""

COMMENTS: dict[str, str] = {
    "archived_at": "PER: archive time; NULL while the chat is active (#162)",
}


def upgrade() -> None:
    op.execute(UPGRADE)
    for column, comment in COMMENTS.items():
        op.execute(f"COMMENT ON COLUMN conversation.chat.{column} IS '{comment}'")


def downgrade() -> None:
    op.execute("DROP INDEX conversation.chat_archived")
    op.execute("ALTER TABLE conversation.chat DROP COLUMN archived_at")
