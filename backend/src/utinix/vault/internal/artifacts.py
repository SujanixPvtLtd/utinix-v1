"""Postgres adapter for ``ArtifactRepository`` (conversation.artifact + .artifact_version).

Mirrors ``FakeArtifactRepository`` to the letter (ADR 0029 step 2b). The API side runs as
``utinix_api`` with the caller's org and user in the request context, so RLS limits every read
and write to the caller's own rows (I-5, I-2). Bodies are uploaded to the ``ut-artifacts``
bucket of the object store Vault already runs (ADR 0014); Postgres holds the pointer and the
metadata the read routes list.

Cross-user reads return ``None``/``[]``, never raise, so the API can map them to 404 without
leaking existence (I-5).

Owner: Vault (Indra).
"""

from __future__ import annotations

import json
from collections.abc import AsyncGenerator, Callable
from contextlib import asynccontextmanager
from datetime import datetime
from typing import cast
from uuid import UUID

from sqlalchemy import Row
from sqlalchemy import text as sql
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from utinix.contracts.text import MaskedText
from utinix.vault.ports import (
    ArtifactCitation,
    ArtifactPage,
    ArtifactType,
    ArtifactVersion,
    NewArtifact,
    ObjectOwner,
    ObjectStore,
    Requester,
    StoredArtifact,
    check_new_artifact,
)

_LIMIT_MIN = 1
_LIMIT_MAX = 200


@asynccontextmanager
async def _as_user(engine: AsyncEngine, who: Requester) -> AsyncGenerator[AsyncConnection]:
    async with engine.begin() as conn:
        await conn.execute(
            sql("SELECT ops.set_request_context(:o, :u, '{}', '{}')"),
            {"o": who.org_id, "u": who.user_id},
        )
        yield conn


def _decode_cursor(cursor: str) -> UUID:
    try:
        return UUID(cursor)
    except ValueError as exc:
        raise ValueError("cursor is not a well-formed uuid") from exc


def _citations_to_jsonb(citations: tuple[ArtifactCitation, ...]) -> str:
    return json.dumps(
        [
            {
                "chunk_id": str(c.chunk_id),
                "document_version_id": str(c.document_version_id),
                "title": c.title,
                "quote": c.quote.value,
            }
            for c in citations
        ]
    )


def _citations_from_jsonb(raw: object) -> tuple[ArtifactCitation, ...]:
    if raw is None:
        return ()
    source: list[dict[str, str]]
    if isinstance(raw, list):
        source = cast("list[dict[str, str]]", raw)
    else:
        source = cast("list[dict[str, str]]", json.loads(cast("str", raw)))
    return tuple(
        ArtifactCitation(
            chunk_id=UUID(item["chunk_id"]),
            document_version_id=UUID(item["document_version_id"]),
            title=item["title"],
            quote=MaskedText(item["quote"]),
        )
        for item in source
    )


_ARTIFACT_SELECT = "id, chat_id, message_id, type, title, current_version, created_at, updated_at"


def _row_to_artifact(
    row: Row[tuple[UUID, UUID, UUID, str, str, int, datetime, datetime]],
) -> StoredArtifact:
    return StoredArtifact(
        id=row.id,
        chat_id=row.chat_id,
        message_id=row.message_id,
        type=cast("ArtifactType", row.type),
        title=MaskedText(row.title),
        current_version=row.current_version,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


class PostgresArtifactRepository:
    """Adapter the real server uses; must match ``FakeArtifactRepository`` behaviour-for-behaviour.

    ``object_store_for(org_id)`` returns an ``ObjectStore`` for one organisation — the same
    factory ``ChatServices.objects`` holds, so bodies land in the per-org ``ut-artifacts``
    bucket (ADR 0014). Nothing here imports the bucket name directly.
    """

    def __init__(
        self,
        engine: AsyncEngine,
        object_store_for: Callable[[UUID], ObjectStore],
    ) -> None:
        self._engine = engine
        self._object_store_for = object_store_for

    async def create(self, who: Requester, new: NewArtifact) -> StoredArtifact:
        check_new_artifact(new)
        body_bytes = new.body.value.encode("utf-8")
        # Insert the artifact row first (inside a transaction) so the body upload can
        # carry ``owner=ObjectOwner(kind='artifact', id=<artifact id>)`` — the scanner
        # decides the clean bucket from the owner, and retention + release tie the bytes
        # back to the row (Lourdu's note on #546, storage option B per #169). If the
        # upload fails, the transaction rolls back and the artifact row disappears, so
        # there is no orphan row with a dead object_id.
        async with _as_user(self._engine, who) as conn:
            chat_exists = await conn.execute(
                sql("SELECT 1 FROM conversation.chat WHERE id = :c AND deleted_at IS NULL"),
                {"c": new.chat_id},
            )
            if chat_exists.first() is None:
                # RLS already limits the chat to the caller's; a miss here means either it
                # does not exist or it is not theirs — indistinguishable by design (I-5).
                raise LookupError("chat not found for this user")
            inserted = await conn.execute(
                sql(
                    "INSERT INTO conversation.artifact "  # noqa: S608 - _ARTIFACT_SELECT is a constant
                    "(org_id, user_id, chat_id, message_id, type, title) "
                    "VALUES (:o, :u, :c, :m, :t, :ti) "
                    f"RETURNING {_ARTIFACT_SELECT}"
                ),
                {
                    "o": who.org_id,
                    "u": who.user_id,
                    "c": new.chat_id,
                    "m": new.message_id,
                    "t": new.type,
                    "ti": new.title.value,
                },
            )
            artifact_row = _row_to_artifact(inserted.one())
            object_id = await self._object_store_for(who.org_id).put(
                body_bytes,
                mime="text/plain",
                privacy_class="PER",
                owner=ObjectOwner(kind="artifact", id=artifact_row.id),
                created_by=who.user_id,
            )
            await conn.execute(
                sql(
                    "INSERT INTO conversation.artifact_version "
                    "(artifact_id, version, object_id, size_bytes, citations, created_by) "
                    "VALUES (:a, 1, :o, :s, CAST(:cj AS jsonb), :cb)"
                ),
                {
                    "a": artifact_row.id,
                    "o": object_id,
                    "s": len(body_bytes),
                    "cj": _citations_to_jsonb(new.citations),
                    "cb": who.user_id,
                },
            )
            return artifact_row

    async def get(
        self, who: Requester, artifact_id: UUID, *, with_body_version: int | None = None
    ) -> StoredArtifact | None:
        del with_body_version  # The port lets callers pass it; this adapter ignores it here
        # because ``get_version`` with ``with_body=True`` is the only path that loads bytes.
        async with _as_user(self._engine, who) as conn:
            result = await conn.execute(
                sql(
                    f"SELECT {_ARTIFACT_SELECT} FROM conversation.artifact "  # noqa: S608
                    "WHERE id = :id AND deleted_at IS NULL"
                ),
                {"id": artifact_id},
            )
            row = result.first()
            return None if row is None else _row_to_artifact(row)

    async def get_version(
        self, who: Requester, artifact_id: UUID, version: int, *, with_body: bool = False
    ) -> ArtifactVersion | None:
        async with _as_user(self._engine, who) as conn:
            result = await conn.execute(
                sql(
                    "SELECT artifact_id, version, object_id, size_bytes, citations, "
                    "created_at, created_by "
                    "FROM conversation.artifact_version "
                    "WHERE artifact_id = :a AND version = :v"
                ),
                {"a": artifact_id, "v": version},
            )
            row = result.first()
            if row is None:
                return None
            body: MaskedText | None = None
            if with_body:
                data = await self._object_store_for(who.org_id).get(row.object_id)
                body = MaskedText(data.decode("utf-8"))
            return ArtifactVersion(
                artifact_id=row.artifact_id,
                version=row.version,
                size_bytes=row.size_bytes,
                citations=_citations_from_jsonb(row.citations),
                created_at=row.created_at,
                created_by=row.created_by,
                body=body,
            )

    async def list_versions(self, who: Requester, artifact_id: UUID) -> list[ArtifactVersion]:
        async with _as_user(self._engine, who) as conn:
            result = await conn.execute(
                sql(
                    "SELECT artifact_id, version, object_id, size_bytes, citations, "
                    "created_at, created_by "
                    "FROM conversation.artifact_version "
                    "WHERE artifact_id = :a ORDER BY version DESC"
                ),
                {"a": artifact_id},
            )
            del who  # RLS already filters through the parent artifact row
            return [
                ArtifactVersion(
                    artifact_id=row.artifact_id,
                    version=row.version,
                    size_bytes=row.size_bytes,
                    citations=_citations_from_jsonb(row.citations),
                    created_at=row.created_at,
                    created_by=row.created_by,
                    body=None,
                )
                for row in result.all()
            ]

    async def list_mine(
        self, who: Requester, *, limit: int = 50, cursor: str | None = None
    ) -> ArtifactPage:
        effective = max(_LIMIT_MIN, min(_LIMIT_MAX, limit))
        # The fake's cursor is the last item's id (UUIDv7, time-ordered), so ``id DESC`` gives
        # the same "newest first" the fake does. Using one key keeps both implementations in
        # step and avoids a (timestamp, id) tuple comparison in SQL.
        async with _as_user(self._engine, who) as conn:
            params: dict[str, object] = {"n": effective + 1}
            where = ["deleted_at IS NULL"]
            if cursor is not None:
                where.append("id < :c")
                params["c"] = _decode_cursor(cursor)
            where_sql = " AND ".join(where)
            result = await conn.execute(
                sql(
                    f"SELECT {_ARTIFACT_SELECT} FROM conversation.artifact "  # noqa: S608
                    f"WHERE {where_sql} ORDER BY id DESC LIMIT :n"
                ),
                params,
            )
            rows = result.all()
            more = len(rows) > effective
            kept = rows[:effective]
            items = tuple(_row_to_artifact(r) for r in kept)
            next_cursor = str(kept[-1].id) if more and kept else None
            return ArtifactPage(items=items, cursor=next_cursor)
