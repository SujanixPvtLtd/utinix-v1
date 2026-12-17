"""`ObjectStore` adapters: the BlobStore of ADR 0014.

Bytes live under a content-addressed key (`sha256/ab/cd/<sha256>`, the table's own check) and
carry no names or owners. Who owns them, their privacy class and their scan state live in
`storage.stored_object`, under the organisation's row-level security. Both adapters share
that bookkeeping and differ only in where the bytes go:

- `LocalObjectStore`: a folder on one machine (P0 development).
- `S3ObjectStore`: SeaweedFS (or any S3 API) in the `ut-*` buckets.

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
from typing import TYPE_CHECKING, Final, Protocol, cast

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from sqlalchemy import text as sql
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from utinix.vault.ports import MIME, PrivacyClass

if TYPE_CHECKING:
    from types_boto3_s3 import S3Client

QUARANTINE: Final = "ut-quarantine"
BUCKETS: Final = ("ut-quarantine", "ut-documents", "ut-derived", "ut-user-files", "ut-artifacts")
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


class _S3Bytes:
    """Bytes in an S3 bucket. boto3 is synchronous, so each call runs on a worker thread."""

    def __init__(self, client: S3Client) -> None:
        self._client = client

    def _exists(self, bucket: str, key: str) -> bool:
        try:
            self._client.head_object(Bucket=bucket, Key=key)
        except ClientError as error:
            if error.response.get("Error", {}).get("Code") in {"404", "NoSuchKey", "NotFound"}:
                return False
            raise
        return True

    def _write(self, bucket: str, key: str, data: bytes) -> None:
        if not self._exists(bucket, key):
            self._client.put_object(
                Bucket=bucket, Key=key, Body=data, ContentType="application/octet-stream"
            )

    def _read(self, bucket: str, key: str) -> bytes:
        return self._client.get_object(Bucket=bucket, Key=key)["Body"].read()

    async def write(self, bucket: str, key: str, data: bytes) -> None:
        await asyncio.to_thread(self._write, bucket, key, data)

    async def read(self, bucket: str, key: str) -> bytes:
        return await asyncio.to_thread(self._read, bucket, key)


class LocalObjectStore(_RecordedObjectStore):
    """`ObjectStore` on a local folder. P0 only: one machine, no replication."""

    def __init__(self, engine: AsyncEngine, org_id: uuid.UUID, root: Path) -> None:
        super().__init__(engine, org_id, _FolderBytes(root))


class S3ObjectStore(_RecordedObjectStore):
    """`ObjectStore` on SeaweedFS through its S3 API (ADR 0014)."""

    def __init__(self, engine: AsyncEngine, org_id: uuid.UUID, client: S3Client) -> None:
        super().__init__(engine, org_id, _S3Bytes(client))


def s3_client(endpoint_url: str, access_key: str, secret_key: str) -> S3Client:
    """A client for the in-network S3 endpoint. Path-style addressing (SeaweedFS has no
    per-bucket DNS); checksums only when an operation requires them, which every S3-compatible
    server accepts. Our own sha256 check on read covers integrity."""
    config = Config(
        s3={"addressing_style": "path"},
        request_checksum_calculation="when_required",
        response_checksum_validation="when_required",
        retries={"max_attempts": 3, "mode": "standard"},
        connect_timeout=5,
        read_timeout=60,
    )
    client: S3Client = boto3.client(
        "s3",
        endpoint_url=endpoint_url,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="us-east-1",  # SeaweedFS ignores it; SigV4 needs one
        config=config,
    )
    return client


def ensure_buckets(client: S3Client) -> list[str]:
    """Create any missing `ut-*` bucket (development and tests; Bedrock provisions production
    with versioning and locks). Returns the buckets it created."""
    have = {b.get("Name") for b in client.list_buckets().get("Buckets", [])}
    created = [b for b in BUCKETS if b not in have]
    for bucket in created:
        client.create_bucket(Bucket=bucket)
    return created
