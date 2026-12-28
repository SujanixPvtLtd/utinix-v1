"""Postgres adapter for `FileSpace`: each person's folders and files, and their shares.

Row-level security (migration 0018) decides visibility through `storage.file_access`; the SQL
here only shapes and orders. Bytes go through the org's `ManagedObjectStore`, so every upload is
quarantined, scanned, deduplicated per owner and integrity-checked on read (ADR 0014).

Owner: Vault (Indra).
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Any, Literal, cast

from sqlalchemy import Row
from sqlalchemy import text as sql
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from utinix.contracts.text import MaskedText
from utinix.vault.internal.outages import outages_as_connection_error
from utinix.vault.ports import (
    MIME,
    TRASH_DAYS,
    Caller,
    DirectoryMatch,
    FileEntry,
    FileExistsInFolderError,
    FileNotReadyError,
    FileShare,
    ManagedObjectStore,
    ObjectOwner,
    QuotaExceededError,
    SpaceUsage,
    UserSpaceUsage,
    require_masked,
)

MAX_NAME = 255
MAX_PURGE = 1000
_UNIQUE = "23505"
_CHECK = "23514"

_ENTRY = (
    "SELECT e.id, e.owner_id, e.parent_id, e.kind, e.name, e.object_id, e.created_at, "
    "e.updated_at, e.trashed_at, storage.file_access(e.id) AS access, o.size_bytes, "
    "o.sniffed_mime AS mime, o.scan_status AS scan, "
    "EXISTS (SELECT 1 FROM storage.file_share s WHERE s.entry_id = e.id) AS shared "
    "FROM storage.file_entry e LEFT JOIN storage.stored_object o ON o.id = e.object_id "
)
_ORDER = " ORDER BY e.kind = 'file', lower(e.name), e.id"


@asynccontextmanager
async def _as(engine: AsyncEngine, who: Caller) -> AsyncGenerator[AsyncConnection]:
    with outages_as_connection_error():
        async with engine.begin() as conn:
            await conn.execute(
                sql("SELECT ops.set_request_context(:o, :u, :g, :r)"),
                {
                    "o": who.org_id,
                    "u": who.user_id,
                    "g": sorted(who.groups),
                    "r": sorted(who.roles),
                },
            )
            yield conn


def _user(who: Caller) -> uuid.UUID:
    if who.user_id is None:
        raise PermissionError("a file space belongs to a person; workers have none")
    return who.user_id


def _name(name: MaskedText) -> str:
    require_masked(name, "file name")
    value = name.value
    if not 1 <= len(value) <= MAX_NAME or "/" in value or "\\" in value or value in {".", ".."}:
        raise ValueError("a name is 1 to 255 characters, without slashes")
    if any(ord(c) < 0x20 for c in value):
        raise ValueError("a name has no control characters")
    return value


def _entry(r: Row[Any]) -> FileEntry:
    return FileEntry(
        id=r.id,
        owner_id=r.owner_id,
        parent_id=r.parent_id,
        kind=r.kind,
        name=MaskedText(r.name),
        access=r.access,
        created_at=r.created_at,
        updated_at=r.updated_at,
        size_bytes=None if r.size_bytes is None else int(r.size_bytes),
        mime=r.mime,
        scan=r.scan,
        trashed_at=r.trashed_at,
        shared=bool(r.shared),
    )


def _is(error: IntegrityError, state: str) -> bool:
    return getattr(error.orig, "sqlstate", None) == state


class PostgresFileSpace:
    """`FileSpace` for one organisation. `objects` is that organisation's object store."""

    def __init__(self, engine: AsyncEngine, org_id: uuid.UUID, objects: ManagedObjectStore) -> None:
        self._engine = engine
        self._org = org_id
        self._objects = objects

    def _check(self, who: Caller) -> None:
        if who.org_id != self._org:
            raise PermissionError("this file space belongs to another organisation")

    async def _row(self, conn: AsyncConnection, entry_id: uuid.UUID) -> Row[Any] | None:
        found = await conn.execute(sql(_ENTRY + "WHERE e.id = :i"), {"i": entry_id})
        return found.first()

    async def _folder(
        self, conn: AsyncConnection, who: Caller, parent: uuid.UUID | None, *, add: bool
    ) -> uuid.UUID:
        """The owner of the space `parent` belongs to, checked to be a live folder the caller
        may add to (`add`) or see."""
        if parent is None:
            return _user(who)
        row = await self._row(conn, parent)
        if row is None or row.kind != "folder" or row.trashed_at is not None:
            raise LookupError("no such folder")
        if add and row.access not in {"owner", "edit"}:
            raise PermissionError("this folder is shared with you to view only")
        return cast("uuid.UUID", row.owner_id)

    async def children(self, who: Caller, parent: uuid.UUID | None) -> list[FileEntry]:
        self._check(who)
        async with _as(self._engine, who) as conn:
            owner = await self._folder(conn, who, parent, add=False)
            where = (
                "WHERE e.owner_id = :o AND e.parent_id IS NULL AND e.trashed_at IS NULL"
                if parent is None
                else "WHERE e.parent_id = :p AND e.trashed_at IS NULL"
            )
            rows = await conn.execute(sql(_ENTRY + where + _ORDER), {"o": owner, "p": parent})
            return [_entry(r) for r in rows]

    async def get(self, who: Caller, entry_id: uuid.UUID) -> FileEntry | None:
        self._check(who)
        async with _as(self._engine, who) as conn:
            row = await self._row(conn, entry_id)
        return None if row is None else _entry(row)

    async def path(self, who: Caller, entry_id: uuid.UUID) -> list[FileEntry]:
        self._check(who)
        async with _as(self._engine, who) as conn:
            chain: list[FileEntry] = []
            current: uuid.UUID | None = entry_id
            while current is not None and len(chain) < 64:
                row = await self._row(conn, current)
                if row is None:  # the first folder above that is not shared with the caller
                    break
                chain.append(_entry(row))
                current = row.parent_id
        return chain[::-1]

    async def _insert(  # noqa: PLR0913, PLR0917 - one entry's columns
        self,
        conn: AsyncConnection,
        who: Caller,
        owner: uuid.UUID,
        parent: uuid.UUID | None,
        kind: Literal["folder", "file"],
        name: str,
        object_id: uuid.UUID | None,
    ) -> uuid.UUID:
        created = await conn.execute(
            sql(
                "INSERT INTO storage.file_entry (org_id, owner_id, parent_id, kind, name, "
                "object_id, created_by) VALUES (:org, :o, :p, :k, :n, :obj, :by) RETURNING id"
            ),
            {
                "org": self._org,
                "o": owner,
                "p": parent,
                "k": kind,
                "n": name,
                "obj": object_id,
                "by": _user(who),
            },
        )
        return cast("uuid.UUID", created.scalar_one())

    async def create_folder(
        self, who: Caller, parent: uuid.UUID | None, name: MaskedText
    ) -> uuid.UUID:
        self._check(who)
        value = _name(name)
        try:
            async with _as(self._engine, who) as conn:
                owner = await self._folder(conn, who, parent, add=True)
                return await self._insert(conn, who, owner, parent, "folder", value, None)
        except IntegrityError as clash:
            if _is(clash, _UNIQUE):
                raise FileExistsInFolderError(value) from None
            raise

    async def add_file(
        self, who: Caller, parent: uuid.UUID | None, name: MaskedText, data: bytes, mime: str
    ) -> uuid.UUID:
        self._check(who)
        value = _name(name)
        if not MIME.fullmatch(mime):
            raise ValueError("mime must look like type/subtype")
        async with _as(self._engine, who) as conn:
            owner = await self._folder(conn, who, parent, add=True)
            taken = await conn.execute(
                sql(
                    "SELECT 1 FROM storage.file_entry WHERE owner_id = :o AND trashed_at IS NULL "
                    "AND parent_id IS NOT DISTINCT FROM :p AND lower(name) = lower(:n)"
                ),
                {"o": owner, "p": parent, "n": value},
            )
            if taken.first() is not None:
                raise FileExistsInFolderError(value)
            room = (
                await conn.execute(sql("SELECT * FROM storage.space_usage(:o)"), {"o": owner})
            ).one()
            if int(room.bytes) + int(room.trashed_bytes) + len(data) > int(room.bytes_limit):
                raise QuotaExceededError
        object_id = await self._objects.put(
            data,
            mime=mime,
            privacy_class="PER",
            owner=ObjectOwner("user_space", owner),
            display_name=name,
            created_by=_user(who),
        )
        try:
            async with _as(self._engine, who) as conn:
                return await self._insert(conn, who, owner, parent, "file", value, object_id)
        except IntegrityError as clash:  # a concurrent upload took the name; the sweep
            if _is(clash, _UNIQUE):  # releases the unused bytes
                raise FileExistsInFolderError(value) from None
            raise

    async def read(self, who: Caller, entry_id: uuid.UUID) -> tuple[FileEntry, bytes]:
        self._check(who)
        async with _as(self._engine, who) as conn:
            row = await self._row(conn, entry_id)
        if row is None or row.kind != "file" or (row.trashed_at and row.access != "owner"):
            raise LookupError("no such file")
        if row.scan == "pending":
            raise FileNotReadyError
        if row.scan == "blocked":
            raise PermissionError("the scanner blocked this file")
        return _entry(row), await self._objects.get(row.object_id)

    async def _update(self, who: Caller, statement: str, params: dict[str, object]) -> bool:
        try:
            async with _as(self._engine, who) as conn:
                done = await conn.execute(sql(statement), params)
                return done.rowcount == 1
        except IntegrityError as clash:
            if _is(clash, _UNIQUE):
                raise FileExistsInFolderError(str(params.get("n", ""))) from None
            if _is(clash, _CHECK):
                raise ValueError("a folder cannot move into itself") from None
            raise

    async def rename(self, who: Caller, entry_id: uuid.UUID, name: MaskedText) -> bool:
        self._check(who)
        value = _name(name)
        return await self._update(
            who,
            "UPDATE storage.file_entry SET name = :n WHERE id = :i AND trashed_at IS NULL",
            {"i": entry_id, "n": value},
        )

    async def move(self, who: Caller, entry_id: uuid.UUID, parent: uuid.UUID | None) -> bool:
        self._check(who)
        me = _user(who)
        if parent is not None:
            target = await self.get(who, parent)
            if target is None or target.kind != "folder" or target.access != "owner":
                raise LookupError("no such folder of yours")
            if target.trashed_at is not None:
                raise LookupError("that folder is in the trash")
        return await self._update(
            who,
            "UPDATE storage.file_entry SET parent_id = :p WHERE id = :i AND owner_id = :me "
            "AND trashed_at IS NULL",
            {"i": entry_id, "p": parent, "me": me},
        )

    async def trash(self, who: Caller, entry_id: uuid.UUID) -> bool:
        self._check(who)
        return await self._update(
            who,
            "UPDATE storage.file_entry SET trashed_at = now() WHERE id = :i AND owner_id = :me "
            "AND trashed_at IS NULL",
            {"i": entry_id, "me": _user(who)},
        )

    async def restore(self, who: Caller, entry_id: uuid.UUID) -> bool:
        self._check(who)
        # Back into its folder, or to the top level when that folder is itself in the trash.
        return await self._update(
            who,
            "UPDATE storage.file_entry e SET trashed_at = NULL, parent_id = CASE WHEN "
            "EXISTS (SELECT 1 FROM storage.file_entry p WHERE p.id = e.parent_id "
            "AND p.trashed_at IS NOT NULL) THEN NULL ELSE e.parent_id END "
            "WHERE e.id = :i AND e.owner_id = :me AND e.trashed_at IS NOT NULL",
            {"i": entry_id, "me": _user(who)},
        )

    async def trashed(self, who: Caller) -> list[FileEntry]:
        self._check(who)
        async with _as(self._engine, who) as conn:
            rows = await conn.execute(
                sql(
                    _ENTRY + "WHERE e.owner_id = :me AND e.trashed_at IS NOT NULL AND NOT EXISTS "  # noqa: S608
                    "(SELECT 1 FROM storage.file_entry p WHERE p.id = e.parent_id "
                    "AND p.trashed_at IS NOT NULL) ORDER BY e.trashed_at DESC"
                ),
                {"me": _user(who)},
            )
            return [_entry(r) for r in rows]

    async def share(
        self,
        who: Caller,
        entry_id: uuid.UUID,
        access: Literal["view", "edit"],
        *,
        user_id: uuid.UUID | None = None,
        group: str | None = None,
    ) -> uuid.UUID:
        self._check(who)
        if (user_id is None) == (group is None):
            raise ValueError("share with one person or one group")
        if group is not None and (not 1 <= len(group) <= 200 or "," in group):
            raise ValueError("a group name is 1 to 200 characters, without commas")
        if user_id == who.user_id:
            raise ValueError("you already own it")
        async with _as(self._engine, who) as conn:
            row = await self._row(conn, entry_id)
            if row is None or row.access != "owner":
                raise PermissionError("only the owner shares an entry")
            who_column = "grantee_user" if user_id is not None else "grantee_group"
            grantee: object = user_id if user_id is not None else group
            await conn.execute(
                sql(f"DELETE FROM storage.file_share WHERE entry_id = :e AND {who_column} = :g"),  # noqa: S608 - one of two fixed column names
                {"e": entry_id, "g": grantee},
            )
            created = await conn.execute(
                sql(
                    "INSERT INTO storage.file_share (org_id, entry_id, grantee_user, "
                    "grantee_group, access, granted_by) VALUES (:o, :e, :u, :g, :a, :by) "
                    "RETURNING id"
                ),
                {
                    "o": self._org,
                    "e": entry_id,
                    "u": user_id,
                    "g": group,
                    "a": access,
                    "by": _user(who),
                },
            )
            return cast("uuid.UUID", created.scalar_one())

    async def unshare(self, who: Caller, share_id: uuid.UUID) -> bool:
        self._check(who)
        async with _as(self._engine, who) as conn:
            done = await conn.execute(
                sql("DELETE FROM storage.file_share WHERE id = :i"), {"i": share_id}
            )
            return done.rowcount == 1

    async def shares(self, who: Caller, entry_id: uuid.UUID) -> list[FileShare]:
        self._check(who)
        async with _as(self._engine, who) as conn:
            rows = await conn.execute(
                sql(
                    "SELECT s.id, s.entry_id, s.access, s.created_at, s.grantee_user, "
                    "s.grantee_group, u.display_name FROM storage.file_share s "
                    "LEFT JOIN identity.app_user u ON u.id = s.grantee_user "
                    "WHERE s.entry_id = :e ORDER BY s.created_at, s.id"
                ),
                {"e": entry_id},
            )
            return [
                FileShare(
                    r.id,
                    r.entry_id,
                    r.access,
                    r.created_at,
                    r.grantee_user,
                    r.grantee_group,
                    r.display_name,
                )
                for r in rows
            ]

    async def shared_with_me(self, who: Caller) -> list[FileEntry]:
        self._check(who)
        async with _as(self._engine, who) as conn:
            rows = await conn.execute(
                sql(
                    _ENTRY + "WHERE e.owner_id <> :me AND e.trashed_at IS NULL AND EXISTS "  # noqa: S608
                    "(SELECT 1 FROM storage.file_share s WHERE s.entry_id = e.id "
                    "AND (s.grantee_user = :me OR s.grantee_group = ANY (:g)))" + _ORDER
                ),
                {"me": _user(who), "g": sorted(who.groups)},
            )
            return [_entry(r) for r in rows]

    async def directory(self, who: Caller, query: str, limit: int = 10) -> list[DirectoryMatch]:
        self._check(who)
        needle = query.strip()
        if not 1 <= len(needle) <= 100 or not 1 <= limit <= 50:
            return []
        like = "%" + needle.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        async with _as(self._engine, who) as conn:
            people = await conn.execute(
                sql(
                    "SELECT id, display_name FROM identity.app_user WHERE status = 'active' "
                    "AND id IS DISTINCT FROM :me AND (display_name ILIKE :q OR email ILIKE :q) "
                    "ORDER BY lower(display_name), id LIMIT :n"
                ),
                {"me": who.user_id, "q": like, "n": limit},
            )
            found = [DirectoryMatch("person", r.display_name, r.id) for r in people]
            groups = await conn.execute(
                sql(
                    "SELECT name FROM identity.user_group WHERE name ILIKE :q "
                    "ORDER BY lower(name) LIMIT :n"
                ),
                {"q": like, "n": limit},
            )
            found += [DirectoryMatch("group", r.name) for r in groups]
        return found[:limit]

    async def usage(self, who: Caller) -> SpaceUsage:
        self._check(who)
        async with _as(self._engine, who) as conn:
            r = (
                await conn.execute(sql("SELECT * FROM storage.space_usage(:o)"), {"o": _user(who)})
            ).one()
        return SpaceUsage(int(r.files), int(r.bytes), int(r.trashed_bytes), int(r.bytes_limit))

    async def usage_by_user(self, who: Caller) -> list[UserSpaceUsage]:
        self._check(who)
        async with _as(self._engine, who) as conn:
            rows = await conn.execute(
                sql(
                    "SELECT f.*, u.display_name FROM storage.file_usage() f "
                    "LEFT JOIN identity.app_user u ON u.id = f.user_id "
                    "ORDER BY f.bytes DESC, f.user_id"
                )
            )
            return [
                UserSpaceUsage(
                    r.user_id,
                    int(r.files),
                    int(r.bytes),
                    int(r.trashed_bytes),
                    int(r.bytes_limit),
                    r.display_name,
                )
                for r in rows
            ]

    async def set_quota(self, who: Caller, user_id: uuid.UUID, bytes_limit: int) -> None:
        self._check(who)
        if "platform_admin" not in who.roles:
            raise PermissionError("only a platform admin sets storage limits")
        if bytes_limit < 0:
            raise ValueError("a limit is zero or more bytes")
        async with _as(self._engine, who) as conn:
            await conn.execute(
                sql(
                    "INSERT INTO storage.file_quota (org_id, user_id, bytes_limit, set_by) "
                    "VALUES (:o, :u, :b, :by) ON CONFLICT (org_id, user_id) "
                    "DO UPDATE SET bytes_limit = EXCLUDED.bytes_limit, set_by = EXCLUDED.set_by"
                ),
                {"o": self._org, "u": user_id, "b": bytes_limit, "by": _user(who)},
            )

    async def purge_trash(self, now: datetime, limit: int = 100) -> int:
        if not 1 <= limit <= MAX_PURGE:
            raise ValueError(f"limit must be 1 to {MAX_PURGE}")
        worker = Caller(self._org, None)
        async with _as(self._engine, worker) as conn:
            purged = await conn.execute(
                sql(
                    "DELETE FROM storage.file_entry WHERE id IN (SELECT id FROM "
                    "storage.file_entry WHERE trashed_at < :t ORDER BY trashed_at LIMIT :n)"
                ),
                {"t": now - timedelta(days=TRASH_DAYS), "n": limit},
            )  # descendants go with them (ON DELETE CASCADE)
            unused = await conn.execute(
                sql(
                    "SELECT o.id FROM storage.stored_object o WHERE o.owner_kind = 'user_space' "
                    "AND o.deleted_at IS NULL AND NOT o.legal_hold AND o.created_at < :t "
                    "AND NOT EXISTS (SELECT 1 FROM storage.file_entry e WHERE e.object_id = o.id) "
                    "LIMIT :n"
                ),
                {"t": now - timedelta(days=1), "n": limit},
            )
            unused_ids = [cast("uuid.UUID", r.id) for r in unused]
        for object_id in unused_ids:
            await self._objects.release(object_id)
        return purged.rowcount
