"""Postgres adapter for `StoredTextReader`: every text column the API or workers write, for the
clear-text identifier scan (`make pii-scan`, CH-33, I-6).

Each read runs in a READ ONLY transaction, so the scan cannot change a row whatever login it
uses. RLS would hide other orgs' rows and make a leak look clean, so a login that does not
bypass RLS is refused before anything is read. Rows stream from the server; nothing is logged.

Owner: Vault (Indra).
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Final

from sqlalchemy import text as sql
from sqlalchemy.ext.asyncio import AsyncEngine

from utinix.vault.internal.outages import outages_as_connection_error
from utinix.vault.ports import StoredText, TextStore

# (store, table, column, row key, value). A new text column the API writes belongs here.
COLUMNS: Final[tuple[tuple[TextStore, str, str, str, str], ...]] = (
    ("db", "conversation.message", "text", "id::text", "text"),
    ("db", "conversation.chat", "title", "id::text", "title"),
    ("db", "conversation.citation", "quote", "id::text", "quote"),
    ("db", "conversation.feedback", "comment", "message_id || '/' || user_id", "comment"),
    ("db", "conversation.attachment", "filename", "id::text", "filename"),
    ("db", "conversation.message_event", "payload", "message_id || '/' || seq", "payload::text"),
    ("db", "conversation.workflow_step", "payload", "workflow_id || '/' || step_key",
     "payload::text"),
    ("db", "conversation.user_preference", "value", "user_id || '/' || key", "value::text"),
    ("db", "storage.stored_object", "display_name", "id::text", "display_name"),
    ("index", "knowledge.chunk", "content", "id::text", "content"),
)  # fmt: skip
_BYPASSES_RLS = "SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = current_user"


class PostgresStoredTextReader:
    def __init__(self, engine: AsyncEngine) -> None:
        self._engine = engine

    async def rows(self, store: TextStore) -> AsyncIterator[StoredText]:
        with outages_as_connection_error():
            async with self._engine.connect() as conn, conn.begin():
                await conn.execute(sql("SET TRANSACTION READ ONLY"))
                if not await conn.scalar(sql(_BYPASSES_RLS)):
                    raise PermissionError("the scan login must bypass RLS to see every org")
                for kind, table, column, key, value in COLUMNS:
                    if kind == store:
                        async for row_key, text in await conn.stream(
                            sql(_select(table, column, key, value))
                        ):
                            yield StoredText(f"{table}.{column}:{row_key}", text)


def _select(table: str, column: str, key: str, value: str) -> str:
    """Only ever called with the constants in COLUMNS, never with input."""
    return f"SELECT {key}, {value} FROM {table} WHERE {column} IS NOT NULL"  # noqa: S608
