"""AdminReads against Postgres (#135): row-level security decides, the cursor pages."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import Engine, text
from sqlalchemy.ext.asyncio import AsyncEngine

from utinix.vault import api as vault

pytestmark = pytest.mark.integration

T0 = datetime(2026, 12, 17, 9, 0, tzinfo=UTC)


def _seed(engine: Engine, org: uuid.UUID) -> uuid.UUID:
    collection = uuid.uuid4()
    with engine.begin() as c:
        c.execute(
            text("INSERT INTO knowledge.collection (id, org_id, name, privacy_class, "
                 "default_audience) VALUES (:i, :o, 'HR policies', 'ORG', '{hr}')"),
            {"i": collection, "o": org},
        )  # fmt: skip
        for minute in range(3):
            c.execute(
                text("INSERT INTO gateway.gateway_request (request_id, org_id, started_at, "
                     "route, alias, user_hmac, reserved_tokens, prompt_tokens, "
                     "completion_tokens, latency_ms, outcome) VALUES (:r, :o, :t, 'general', "
                     "'reason', 'k3J9xQ2mT8vW1zYb', 10, 5, 5, 900, 'ok')"),
                {"r": uuid.uuid4(), "o": org, "t": T0 + timedelta(minutes=minute)},
            )  # fmt: skip
    return collection


async def test_roles_decide_what_the_console_sees(
    api_engine: AsyncEngine, migrated_engine: Engine
) -> None:
    org = uuid.uuid4()
    collection = _seed(migrated_engine, org)

    owner = vault.create_admin_reads(api_engine, org, ("knowledge_owner",))
    found = await owner.collections(50)
    assert [(c.id, c.default_audience, c.document_count) for c in found] == [
        (collection, ("hr",), 0)
    ]
    assert await owner.documents(collection, 50) == []
    # A knowledge owner may not read the request log; the policy returns no rows.
    assert await owner.gateway_requests(50, None) == []

    nobody = vault.create_admin_reads(api_engine, org, ())
    assert await nobody.collections(50) == []
    assert await nobody.documents(collection, 50) is None

    elsewhere = vault.create_admin_reads(api_engine, uuid.uuid4(), ("auditor",))
    assert await elsewhere.gateway_requests(50, None) == []


async def test_the_request_log_pages_newest_first(
    api_engine: AsyncEngine, migrated_engine: Engine
) -> None:
    org = uuid.uuid4()
    _seed(migrated_engine, org)
    auditor = vault.create_admin_reads(api_engine, org, ("auditor",))

    first = await auditor.gateway_requests(2, None)
    assert [r.started_at for r in first] == [T0 + timedelta(minutes=2), T0 + timedelta(minutes=1)]
    rest = await auditor.gateway_requests(2, (first[-1].started_at, first[-1].request_id))
    assert [r.started_at for r in rest] == [T0]
    assert await auditor.ping()


async def test_overview_counts_follow_the_policies(
    api_engine: AsyncEngine, migrated_engine: Engine
) -> None:
    org = uuid.uuid4()
    now = datetime.now(UTC)
    day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    with migrated_engine.begin() as c:
        for at, who, first in (
            (day, "k3J9xQ2mT8vW1zYb", 700),
            (day, "Zp4LmQ8rT2vW9xYa", 900),
            (day - timedelta(days=2), "k3J9xQ2mT8vW1zYb", None),
        ):
            c.execute(
                text(
                    "INSERT INTO gateway.gateway_request (request_id, org_id, started_at, "
                    "route, alias, user_hmac, reserved_tokens, prompt_tokens, "
                    "completion_tokens, latency_ms, first_token_ms, outcome) VALUES (:r, :o, "
                    ":t, 'general', 'reason', :u, 10, 5, 5, 900, :f, 'ok')"
                ),
                {"r": uuid.uuid4(), "o": org, "t": at, "u": who, "f": first},
            )
        c.execute(
            text("INSERT INTO governance.shield_decision (id, org_id, at, request_id, stage, "
                 "rule, action, mode) VALUES (:i, :o, :t, :r, 'ingress', 'pii.aadhaar', "
                 "'block', 'enforce')"),
            {"i": uuid.uuid4(), "o": org, "t": day, "r": uuid.uuid4()},
        )  # fmt: skip

    auditor = vault.create_admin_reads(api_engine, org, ("auditor",))
    stats = await auditor.request_stats(day, now)
    assert (stats.today, stats.answered_today, stats.active_staff_30d) == (2, 2, 2)
    assert stats.first_token_p95_ms == 900
    assert len(stats.per_day) == 30
    assert (stats.per_day[-1], stats.per_day[-3]) == (2, 1)
    shield = await auditor.shield_stats(day)
    assert (shield.checked_in, shield.blocked) == (1, 1)

    # A knowledge owner reads neither log: the policies leave nothing to count.
    owner = vault.create_admin_reads(api_engine, org, ("knowledge_owner",))
    assert (await owner.request_stats(day, now)).today == 0
    assert (await owner.shield_stats(day)).blocked == 0
