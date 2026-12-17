"""`ObjectStore` adapters: the BlobStore of ADR 0014.

Bytes live under a content-addressed key (`sha256/ab/cd/<sha256>`, the table's own check) and
carry no names or owners. Who owns them, their privacy class and their scan state live in
`storage.stored_object`, under the organisation's row-level security. Both adapters share
that bookkeeping and differ only in where the bytes go:

- `LocalObjectStore`: a folder on one machine (P0 development).
- SeaweedFS (S3 API) comes next behind the same bookkeeping.

Bytes are written before their row: a crash in between leaves unreferenced bytes, which the
reconciler removes, never a row without bytes. Reads check the bytes against the recorded
sha256, so a swapped or damaged object is an error, not an answer.

Owner: Vault (Indra).
"""

from __future__ import annotations

import asyncio
import hashlib
import uuid
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Final, Protocol, cast

from sqlalchemy import text as sql
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from utinix.vault.ports import MIME, PrivacyClass

QUARANTINE: Final = "ut-quarantine"
MAX_OBJECT_BYTES: Final = 200 * 1024 * 1024  # the upload limit shown to staff (200 MB a file)


def object_key(digest: str) -> str:
    return f"sha256/{digest[:2]}/{digest[2:4]}/{digest}"


class _Bytes(Protocol):
    """Where the bytes go. Keys are content-addressed, so a second write of a key is a no-op."""

    async def write(self, bucket: str, key: str, data: bytes) -> None: ...
    async def read(self, bucket: str, key: str) -> bytes: ...


@asynccontextmanager
async def _scoped(engine: AsyncEngine, org_id: uuid.UUID) -> AsyncGenerator[AsyncConnection]:
    async with engine.begin() as conn:
        await conn.execute(sql("SELECT set_config('app.org_id', :o, true)"), {"o": str(org_id)})
        yield conn


class _RecordedObjectStore:
    """`ObjectStore` bookkeeping in `storage.stored_object`, over any `_Bytes`."""

    def __init__(self, engine: AsyncEngine, org_id: uuid.UUID, store: _Bytes) -> None:
        self._engine = engine
        self._org = org_id
        self._bytes = store

    async def put(self, data: bytes, *, mime: str, privacy_class: PrivacyClass) -> uuid.UUID:
        if not MIME.fullmatch(mime):
            raise ValueError("mime must look like type/subtype")
        if len(data) > MAX_OBJECT_BYTES:
            raise ValueError("object is larger than the upload limit")
        digest = hashlib.sha256(data).hexdigest()
        key = object_key(digest)
        async with _scoped(self._engine, self._org) as conn:
            found = (
                await conn.execute(
                    sql(
                        "SELECT id FROM storage.stored_object WHERE org_id = :o "
                        "AND sha256 = :s AND deleted_at IS NULL ORDER BY created_at LIMIT 1"
                    ),
                    {"o": self._org, "s": digest},
                )
            ).first()
            if found is not None:
                return cast("uuid.UUID", found.id)
            await self._bytes.write(QUARANTINE, key, data)
            created = uuid.uuid4()
            await conn.execute(
                sql(
                    "INSERT INTO storage.stored_object (id, org_id, bucket, object_key, sha256, "
                    "size_bytes, sniffed_mime, privacy_class) VALUES (:i, :o, :b, :k, :s, :n, "
                    ":m, :p)"
                ),
                {"i": created, "o": self._org, "b": QUARANTINE, "k": key, "s": digest,
                 "n": len(data), "m": mime, "p": privacy_class},
            )  # fmt: skip
            return created

    async def get(self, object_id: uuid.UUID) -> bytes:
        async with _scoped(self._engine, self._org) as conn:
            row = (
                await conn.execute(
                    sql(
                        "SELECT bucket, object_key, sha256 FROM storage.stored_object "
                        "WHERE id = :i AND deleted_at IS NULL"
                    ),
                    {"i": object_id},
                )
            ).first()
        if row is None:
            raise LookupError("no such object")
        data = await self._bytes.read(str(row.bucket), str(row.object_key))
        if hashlib.sha256(data).hexdigest() != row.sha256:
            raise ValueError("stored bytes do not match their recorded sha256")
        return data


class _FolderBytes:
    """Bytes at `root/<key>`; the bucket is not part of the path (P0, one machine)."""

    def __init__(self, root: Path) -> None:
        self._root = root

    def _path(self, key: str) -> Path:
        path = (self._root / key).resolve()
        if self._root.resolve() not in path.parents:
            raise ValueError("object key escapes the store")
        return path

    @staticmethod
    def _write_once(path: Path, data: bytes) -> None:
        """Write once, atomically: a reader sees the whole file or none of it."""
        if path.exists():
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        partial = path.with_suffix(f".partial.{uuid.uuid4().hex}")
        partial.write_bytes(data)
        partial.replace(path)

    async def write(self, bucket: str, key: str, data: bytes) -> None:
        await asyncio.to_thread(self._write_once, self._path(key), data)

    async def read(self, bucket: str, key: str) -> bytes:
        return await asyncio.to_thread(self._path(key).read_bytes)


class LocalObjectStore(_RecordedObjectStore):
    """`ObjectStore` on a local folder. P0 only: one machine, no replication."""

    def __init__(self, engine: AsyncEngine, org_id: uuid.UUID, root: Path) -> None:
        super().__init__(engine, org_id, _FolderBytes(root))
