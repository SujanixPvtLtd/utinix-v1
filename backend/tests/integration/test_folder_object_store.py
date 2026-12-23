"""The folder object store (ADR 0027) against the migrated Postgres: the file lifecycle of
ADR 0014 (quarantine, scan verdicts, holds, retention, row-level security) on real rows.

Ported from the SeaweedFS tests when SeaweedFS was removed. Every bucket shares one folder, so
"which bucket" is the row's `bucket` column and "are the bytes there" is a file in the folder.
"""

from __future__ import annotations

import asyncio
import hashlib
import re
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Final

import pytest
from sqlalchemy import Engine, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncEngine

from utinix.contracts.text import MaskedText
from utinix.vault.api import scan_uploads
from utinix.vault.fakes import EICAR, FakeVirusScanner
from utinix.vault.internal.objects import LocalObjectStore
from utinix.vault.ports import ObjectOwner, ObjectUsage

pytestmark = pytest.mark.integration

ENGINE: Final = "clamav:1.4/27512"
KEY: Final = re.compile(r"^sha256/[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f]{64}$")


def key_of(data: bytes) -> str:
    digest = hashlib.sha256(data).hexdigest()
    return f"sha256/{digest[:2]}/{digest[2:4]}/{digest}"


def row(engine: Engine, object_id: uuid.UUID) -> tuple[str, str]:
    with engine.connect() as conn:
        found = conn.execute(
            text("SELECT bucket, scan_status FROM storage.stored_object WHERE id = :i"),
            {"i": object_id},
        ).one()
    return str(found.bucket), str(found.scan_status)


def files_in(root: Path) -> list[str]:
    return [p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()]


def count_rows(engine: Engine, org_id: uuid.UUID) -> int:
    with engine.connect() as conn:
        return conn.execute(
            text("SELECT count(*) FROM storage.stored_object WHERE org_id = :o"), {"o": org_id}
        ).scalar_one()


async def test_put_lands_in_quarantine_once_and_reads_back(
    api_engine: AsyncEngine, migrated_engine: Engine, tmp_path: Path
) -> None:
    org_id = uuid.uuid4()
    store = LocalObjectStore(api_engine, org_id, tmp_path)
    data = b"Tariff order 2026-27, clause 6.3: readings every 30 days.\n" * 50
    first = await store.put(data, mime="text/plain", privacy_class="ORG")
    assert await store.put(data, mime="text/plain", privacy_class="ORG") == first
    assert count_rows(migrated_engine, org_id) == 1
    assert await store.get(first) == data
    assert (tmp_path / key_of(data)).stat().st_size == len(data)
    assert row(migrated_engine, first) == ("ut-quarantine", "pending")


async def test_paths_carry_no_names_or_owners(api_engine: AsyncEngine, tmp_path: Path) -> None:
    store = LocalObjectStore(api_engine, uuid.uuid4(), tmp_path)
    await store.put(b"Leave Rules 2024 for Priya Sen", mime="text/plain", privacy_class="PER",
                    display_name=MaskedText("leave-rules.txt"))  # fmt: skip
    keys = await asyncio.to_thread(files_in, tmp_path)
    assert keys
    assert all(KEY.fullmatch(k) for k in keys)


async def test_another_org_cannot_read_it(api_engine: AsyncEngine, tmp_path: Path) -> None:
    mine = LocalObjectStore(api_engine, uuid.uuid4(), tmp_path)
    object_id = await mine.put(b"HR circular C-17/2025", mime="text/plain", privacy_class="ORG")
    with pytest.raises(LookupError):
        await LocalObjectStore(api_engine, uuid.uuid4(), tmp_path).get(object_id)


async def test_damaged_or_resized_bytes_are_an_error_not_an_answer(
    api_engine: AsyncEngine, tmp_path: Path
) -> None:
    store = LocalObjectStore(api_engine, uuid.uuid4(), tmp_path)
    data = b"Supply Code amendment 3"
    object_id = await store.put(data, mime="text/plain", privacy_class="ORG")
    (tmp_path / key_of(data)).write_bytes(b"Supply Code amendment 4")
    with pytest.raises(ValueError, match="sha256"):
        await store.get(object_id)
    (tmp_path / key_of(data)).write_bytes(data + b" and more")
    with pytest.raises(ValueError, match="size"):
        await store.get(object_id)


async def test_bad_input_is_refused(api_engine: AsyncEngine, tmp_path: Path) -> None:
    store = LocalObjectStore(api_engine, uuid.uuid4(), tmp_path)
    with pytest.raises(ValueError, match="mime"):
        await store.put(b"x", mime="text", privacy_class="ORG")


async def test_clean_verdict_moves_out_of_quarantine_and_only_the_scanner_may(
    api_engine: AsyncEngine, worker_engine: AsyncEngine, migrated_engine: Engine, tmp_path: Path
) -> None:
    org_id, data = uuid.uuid4(), b"Safety SOP: isolate the 11 kV feeder " + secrets.token_bytes(8)
    object_id = await LocalObjectStore(api_engine, org_id, tmp_path).put(
        data, mime="text/plain", privacy_class="ORG"
    )
    plain_worker = LocalObjectStore(worker_engine, org_id, tmp_path)
    with pytest.raises(DBAPIError, match="only the scanner"):
        await plain_worker.record_verdict(object_id, "clean", move_to="ut-documents", engine=ENGINE)
    scanner = LocalObjectStore(worker_engine, org_id, tmp_path, roles=("scanner",))
    await scanner.record_verdict(object_id, "clean", move_to="ut-documents", engine=ENGINE)
    assert row(migrated_engine, object_id) == ("ut-documents", "clean")
    assert await scanner.get(object_id) == data  # one folder: leaving quarantine keeps the bytes
    assert await scanner.download_link(object_id) is None  # no links from a folder: the API streams
    with pytest.raises(ValueError, match="final"):
        await scanner.record_verdict(
            object_id, "blocked", move_to="ut-documents", engine=ENGINE, reason="malware"
        )


async def test_a_blocked_object_stays_in_quarantine_and_is_never_read_back(
    api_engine: AsyncEngine, worker_engine: AsyncEngine, migrated_engine: Engine, tmp_path: Path
) -> None:
    """#90: an object the scanner blocked must not reach ingestion or a download."""
    org_id = uuid.uuid4()
    api = LocalObjectStore(api_engine, org_id, tmp_path)
    object_id = await api.put(b"EICAR " + secrets.token_bytes(8), mime="text/plain",
                              privacy_class="ORG")  # fmt: skip
    scanner = LocalObjectStore(worker_engine, org_id, tmp_path, roles=("scanner",))
    await scanner.record_verdict(
        object_id, "blocked", move_to="ut-documents", engine=ENGINE, reason="malware"
    )
    assert row(migrated_engine, object_id) == ("ut-quarantine", "blocked")
    with pytest.raises(PermissionError, match="blocked"):
        await api.get(object_id)


async def test_a_block_needs_a_known_reason_and_an_engine(
    api_engine: AsyncEngine, worker_engine: AsyncEngine, tmp_path: Path
) -> None:
    org_id = uuid.uuid4()
    object_id = await LocalObjectStore(api_engine, org_id, tmp_path).put(
        b"locked.pdf " + secrets.token_bytes(8), mime="application/pdf", privacy_class="ORG"
    )
    scanner = LocalObjectStore(worker_engine, org_id, tmp_path, roles=("scanner",))
    with pytest.raises(ValueError, match="reason"):
        await scanner.record_verdict(object_id, "blocked", move_to="ut-documents", engine=ENGINE)
    with pytest.raises(ValueError, match="engine"):
        await scanner.record_verdict(
            object_id, "blocked", move_to="ut-documents", engine="clam av", reason="encrypted"
        )
    await scanner.record_verdict(
        object_id, "blocked", move_to="ut-documents", engine=ENGINE, reason="encrypted"
    )


async def test_release_keeps_shared_bytes_and_respects_legal_hold(
    api_engine: AsyncEngine, worker_engine: AsyncEngine, tmp_path: Path
) -> None:
    data = b"Board note draft " + secrets.token_bytes(8)
    first, second = uuid.uuid4(), uuid.uuid4()
    one = await LocalObjectStore(api_engine, first, tmp_path).put(
        data, mime="text/plain", privacy_class="ORG"
    )
    two = await LocalObjectStore(api_engine, second, tmp_path).put(
        data, mime="text/plain", privacy_class="ORG"
    )
    admin = LocalObjectStore(api_engine, first, tmp_path, roles=("security_admin",))
    await admin.set_legal_hold(one, True)
    janitor_one = LocalObjectStore(worker_engine, first, tmp_path)
    with pytest.raises(PermissionError, match="legal hold"):
        await janitor_one.release(one)
    await admin.set_legal_hold(one, False)
    assert await janitor_one.release(one) is False  # the other org still uses the bytes
    assert (tmp_path / key_of(data)).exists()
    with pytest.raises(LookupError):
        await janitor_one.get(one)
    assert await LocalObjectStore(worker_engine, second, tmp_path).release(two) is True
    assert not (tmp_path / key_of(data)).exists()  # last user: bytes go


async def test_a_clean_row_keeps_bytes_another_bucket_still_needs(
    api_engine: AsyncEngine, worker_engine: AsyncEngine, tmp_path: Path
) -> None:
    """Buckets share the folder: releasing a quarantined row must not delete a clean row's file."""
    org_id, data = uuid.uuid4(), b"Shared SOP " + secrets.token_bytes(8)
    api = LocalObjectStore(api_engine, org_id, tmp_path)
    kept = await api.put(data, mime="text/plain", privacy_class="ORG",
                         owner=ObjectOwner("message", uuid.uuid4()))  # fmt: skip
    dropped = await api.put(data, mime="text/plain", privacy_class="ORG",
                            owner=ObjectOwner("message", uuid.uuid4()))  # fmt: skip
    scanner = LocalObjectStore(worker_engine, org_id, tmp_path, roles=("scanner",))
    await scanner.record_verdict(kept, "clean", move_to="ut-user-files", engine=ENGINE)
    assert await LocalObjectStore(worker_engine, org_id, tmp_path).release(dropped) is False
    assert await api.get(kept) == data


async def test_only_a_security_admin_sets_a_hold(api_engine: AsyncEngine, tmp_path: Path) -> None:
    api = LocalObjectStore(api_engine, uuid.uuid4(), tmp_path)
    object_id = await api.put(b"Vigilance file " + secrets.token_bytes(8), mime="text/plain",
                              privacy_class="RST")  # fmt: skip
    with pytest.raises(LookupError, match="not allowed"):
        await api.set_legal_hold(object_id, True)


async def test_a_stricter_privacy_class_never_reuses_a_row(
    api_engine: AsyncEngine, tmp_path: Path
) -> None:
    api = LocalObjectStore(api_engine, uuid.uuid4(), tmp_path)
    data = b"Pay slip " + secrets.token_bytes(8)
    as_org = await api.put(data, mime="text/plain", privacy_class="ORG")
    assert await api.put(data, mime="text/plain", privacy_class="PER") != as_org


async def test_usage_counts_live_uploads_and_names_are_masked_only(
    api_engine: AsyncEngine, worker_engine: AsyncEngine, tmp_path: Path
) -> None:
    org_id, person = uuid.uuid4(), uuid.uuid4()
    api = LocalObjectStore(api_engine, org_id, tmp_path)
    first = await api.put(b"a" * 100 + secrets.token_bytes(8), mime="text/plain",
                          privacy_class="ORG", created_by=person,
                          display_name=MaskedText("leave-form.pdf"))  # fmt: skip
    await api.put(b"b" * 50 + secrets.token_bytes(8), mime="text/plain", privacy_class="ORG",
                  created_by=person)  # fmt: skip
    assert await api.usage(person) == ObjectUsage(files=2, bytes=166)
    await LocalObjectStore(worker_engine, org_id, tmp_path).release(first)
    assert await api.usage(person) == ObjectUsage(files=1, bytes=58)
    with pytest.raises(TypeError, match="MaskedText"):
        await api.put(b"c", mime="text/plain", privacy_class="ORG",
                      display_name="Priya Sen payslip.pdf")  # type: ignore[arg-type]  # fmt: skip


async def test_concurrent_puts_of_one_file_make_one_row(
    api_engine: AsyncEngine, migrated_engine: Engine, tmp_path: Path
) -> None:
    org_id, data = uuid.uuid4(), b"Tariff order " + secrets.token_bytes(8)
    store = LocalObjectStore(api_engine, org_id, tmp_path)
    ids = await asyncio.gather(
        *(store.put(data, mime="text/plain", privacy_class="ORG") for _ in range(6))
    )
    assert len(set(ids)) == 1
    assert count_rows(migrated_engine, org_id) == 1


async def test_retention_sweep_releases_only_expired_unheld_objects(
    api_engine: AsyncEngine, worker_engine: AsyncEngine, tmp_path: Path
) -> None:
    org_id, now = uuid.uuid4(), datetime.now(UTC)
    api = LocalObjectStore(api_engine, org_id, tmp_path)
    admin = LocalObjectStore(api_engine, org_id, tmp_path, roles=("security_admin",))
    janitor = LocalObjectStore(worker_engine, org_id, tmp_path)
    files = {name: b"%s %s" % (name.encode(), secrets.token_hex(4).encode())
             for name in ("expired", "held", "future", "forever")}  # fmt: skip
    until = {"expired": now - timedelta(days=1), "held": now - timedelta(days=2),
             "future": now + timedelta(days=1), "forever": None}  # fmt: skip
    ids = {n: await api.put(d, mime="text/plain", privacy_class="ORG", retention_until=until[n])
           for n, d in files.items()}  # fmt: skip
    await admin.set_legal_hold(ids["held"], True)
    assert await janitor.release_expired(now) == 1
    assert not (tmp_path / key_of(files["expired"])).exists()
    with pytest.raises(LookupError):
        await api.get(ids["expired"])
    for kept in ("held", "future", "forever"):
        assert await api.get(ids[kept]) == files[kept]
    assert await janitor.release_expired(now) == 0
    with pytest.raises(ValueError, match="limit"):
        await janitor.release_expired(now, limit=0)
    with pytest.raises(ValueError, match="aware"):
        await janitor.release_expired(datetime(2026, 12, 18))  # noqa: DTZ001 - the point


async def test_the_scan_job_judges_only_its_own_orgs_uploads(
    api_engine: AsyncEngine, worker_engine: AsyncEngine, migrated_engine: Engine, tmp_path: Path
) -> None:
    org_id, other_org = uuid.uuid4(), uuid.uuid4()
    api = LocalObjectStore(api_engine, org_id, tmp_path)
    ok = await api.put(b"fine " + secrets.token_bytes(8), mime="text/plain", privacy_class="ORG")
    bad = await api.put(b"x" + EICAR + secrets.token_bytes(8), mime="text/plain",
                        privacy_class="ORG")  # fmt: skip
    theirs = await LocalObjectStore(api_engine, other_org, tmp_path).put(
        b"theirs " + secrets.token_bytes(8), mime="text/plain", privacy_class="ORG"
    )
    scanner = LocalObjectStore(worker_engine, org_id, tmp_path, roles=("scanner",))
    assert {p.id for p in await scanner.pending()} == {ok, bad}
    assert await scan_uploads(scanner, FakeVirusScanner()) == (1, 1)
    assert row(migrated_engine, ok) == ("ut-documents", "clean")
    assert row(migrated_engine, bad) == ("ut-quarantine", "blocked")
    assert await scanner.pending() == []
    other = LocalObjectStore(worker_engine, other_org, tmp_path, roles=("scanner",))
    assert [p.id for p in await other.pending()] == [theirs]
