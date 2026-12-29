"""`make pii-scan` against a migrated Testcontainers database with planted identifiers: each is
found and placed by row key, masked rows are clean, and a login that RLS filters is refused."""

from __future__ import annotations

import json
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from sqlalchemy import Engine, text
from testcontainers.community.postgres import PostgresContainer

from utinix.shield.api import SeedSet
from utinix_server.pii_scan import main

pytestmark = pytest.mark.integration

SEEDS = SeedSet.for_run("p0-gate")
CHAT, CHUNK, ORG, USER = (uuid.uuid4() for _ in range(4))


@pytest.fixture
def planted(migrated_engine: Engine) -> Iterator[str]:
    """Plants the seeds in one message and a phone in one chunk; yields the message's id."""
    rows = {"chat": CHAT, "chunk": CHUNK, "org": ORG, "user": USER}
    with migrated_engine.begin() as conn:
        conn.execute(text("SET LOCAL session_replication_role = replica"))  # no FK parents
        conn.execute(
            text("INSERT INTO conversation.chat (id, org_id, user_id, title) "
                 "VALUES (:chat, :org, :user, 'bill for [PHONE]')"), rows)  # fmt: skip
        leak = conn.scalar(
            text("INSERT INTO conversation.message (org_id, chat_id, user_id, role, text) VALUES "
                 "(:org, :chat, :user, 'user', :leak), (:org, :chat, :user, 'user', :masked) "
                 "RETURNING id"),
            {**rows, "leak": SEEDS.sentence(), "masked": "Aadhaar XXXX XXXX 2346, ph XXXXXX3210"},
        )  # fmt: skip
        conn.execute(
            text("INSERT INTO knowledge.chunk (id, org_id, document_version_id, ordinal, audience,"
                 " status, valid, content) VALUES (:chunk, :org, :org, 0, '{all}', 'effective',"
                 " tstzrange(now(), NULL), 'helpline 9876543210')"), rows)  # fmt: skip
    yield str(leak)
    with migrated_engine.begin() as conn:
        conn.execute(text("DELETE FROM knowledge.chunk WHERE id = :chunk"), rows)
        conn.execute(text("DELETE FROM conversation.message WHERE chat_id = :chat"), rows)
        conn.execute(text("DELETE FROM conversation.chat WHERE id = :chat"), rows)


def test_planted_identifiers_are_found_by_row(
    planted: str, pg_container: PostgresContainer, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("UTINIX_SCAN_DATABASE_URL", pg_container.get_connection_url())
    out = tmp_path / "record.json"
    assert main(["--logs", str(tmp_path), "--out", str(out)]) == 1
    record = out.read_text(encoding="utf-8")
    assert SEEDS.aadhaar not in record
    assert "9876543210" not in record
    stores: list[dict[str, object]] = json.loads(record)["stores"]
    db, index = stores[0], stores[1]
    assert db["found"] == {"aadhaar": 1, "phone": 1, "consumer_number": 1}
    assert db["seeded"] == {"aadhaar": 1, "phone": 1, "consumer_number": 1, "pan": 1}
    kinds = ("aadhaar", "phone", "consumer_number", "pan")
    assert db["where"] == {k: [f"conversation.message.text:{planted}"] for k in kinds}
    assert index["where"] == {"phone": [f"knowledge.chunk.content:{CHUNK}"]}


def test_a_login_that_rls_filters_is_refused(
    api_url: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("UTINIX_SCAN_DATABASE_URL", api_url)
    assert main(["--out", str(tmp_path / "record.json")]) == 2
    assert not (tmp_path / "record.json").exists()
