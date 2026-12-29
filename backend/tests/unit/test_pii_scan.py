"""`make pii-scan` on fakes: planted identifiers are counted and placed in every store, masked
text and Pulse's own log fields are clean, and the record never holds a matched value (I-1)."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from utinix.proof_runtime.pii_scan import scan, write
from utinix.shield.api import SeedSet
from utinix.vault.fakes import FakeStoredTextReader
from utinix.vault.ports import StoredText
from utinix_server.pii_scan import main

AADHAAR = SeedSet.for_run("planted").aadhaar  # a valid check digit, not one of the run's seeds
PHONE, CONSUMER = "9876543210", "412345678"
PULSE_LINE = (
    '{"ts":"2026-12-23T10:56:37.123+00:00","level":"info","event":"weave.answer",'
    '"trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","span_id":"00f067aa0ba902b7"}\n'
)


def reader() -> FakeStoredTextReader:
    return FakeStoredTextReader({
        "db": [
            StoredText("conversation.message.text:m1", f"my aadhaar {AADHAAR} please"),
            StoredText("conversation.message.text:m2", "masked: XXXX XXXX 2346, XXXXXX3210"),
            StoredText("conversation.chat.title:c1", "[AADHAAR] and [PHONE] bill"),
        ],
        "index": [StoredText("knowledge.chunk.content:k1", f"call {PHONE} for help")],
    })  # fmt: skip


async def test_planted_values_are_counted_and_placed_never_copied(tmp_path: Path) -> None:
    logs = tmp_path / "logs"
    logs.mkdir()
    (logs / "api.jsonl").write_text(PULSE_LINE + f"consumer no {CONSUMER}\n", encoding="utf-8")
    reports = await scan(reader(), [logs], "p0-gate")
    out = tmp_path / "record.json"
    assert write(reports, "p0-gate", datetime.now(UTC), out) is False
    text = out.read_text(encoding="utf-8")
    assert not any(value in text for value in (AADHAAR, PHONE, CONSUMER))
    stores = {s["store"]: s for s in json.loads(text)["stores"]}
    assert stores["db"]["scanned"] == 3
    assert stores["db"]["found"] == {"aadhaar": 1}
    assert stores["db"]["where"] == {"aadhaar": ["conversation.message.text:m1"]}
    assert stores["index"]["where"] == {"phone": ["knowledge.chunk.content:k1"]}
    assert stores["logs:logs"]["found"] == {"consumer_number": 1}
    assert stores["logs:logs"]["where"] == {"consumer_number": ["api.jsonl:2"]}


async def test_masked_stores_are_clean(tmp_path: Path) -> None:
    clean = FakeStoredTextReader({"db": [StoredText("conversation.chat.title:c1", "[AADHAAR]")]})
    out = tmp_path / "record.json"
    assert write(await scan(clean, [], "p0-gate"), "p0-gate", datetime.now(UTC), out) is True
    assert json.loads(out.read_text(encoding="utf-8"))["clean"] is True


async def test_a_login_that_rls_filters_is_refused() -> None:
    with pytest.raises(PermissionError):
        await scan(FakeStoredTextReader(bypasses_rls=False), [], "p0-gate")


def test_cannot_scan_without_a_database_or_with_a_missing_log_folder(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("UTINIX_SCAN_DATABASE_URL", raising=False)
    assert main(["--out", str(tmp_path / "r.json")]) == 2
    monkeypatch.setenv("UTINIX_SCAN_DATABASE_URL", "postgresql+psycopg://x@127.0.0.1:1/x")
    assert main(["--logs", str(tmp_path / "missing"), "--out", str(tmp_path / "r.json")]) == 2
    assert not (tmp_path / "r.json").exists()
