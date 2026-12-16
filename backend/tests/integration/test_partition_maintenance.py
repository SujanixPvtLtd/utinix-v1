"""Migration 0012: the worker keeps months ahead and drops expired ones; the floor is locked."""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import Connection, Engine, text
from sqlalchemy.exc import DBAPIError, ProgrammingError

pytestmark = pytest.mark.integration

TODAY = datetime.now(UTC).date()


@pytest.fixture
def conn(migrated_engine: Engine) -> Iterator[Connection]:
    with migrated_engine.connect() as c:
        tx = c.begin()
        yield c
        tx.rollback()


def partitions(conn: Connection, table: str) -> set[str]:
    rows = conn.execute(
        text(
            "SELECT inhrelid::regclass::text FROM pg_inherits "
            "WHERE inhparent = CAST(:t AS regclass)"
        ),
        {"t": table},
    )
    return set(rows.scalars())


def test_worker_creates_months_ahead_and_api_cannot(conn: Connection) -> None:
    conn.execute(text("SET LOCAL ROLE utinix_worker"))
    ahead = TODAY.replace(day=1) + timedelta(days=200)
    created = conn.execute(
        text("SELECT ops.ensure_month_partitions('gateway.gateway_request', :d, 2)"), {"d": ahead}
    ).scalar_one()
    assert created == 2
    conn.execute(text("RESET ROLE"))
    conn.execute(text("SET LOCAL ROLE utinix_api"))
    with pytest.raises(ProgrammingError, match="permission denied"):
        conn.execute(text("SELECT ops.ensure_month_partitions('gateway.gateway_request', :d, 1)"),
                     {"d": ahead})  # fmt: skip


def test_expired_months_are_dropped_but_never_inside_the_floor(conn: Connection) -> None:
    old = TODAY.replace(day=1) - timedelta(days=800)
    conn.execute(text("SELECT ops.ensure_month_partitions('governance.shield_decision', :d, 1)"),
                 {"d": old})  # fmt: skip
    name = f"governance.shield_decision_{old:%Y%m}"
    assert name in partitions(conn, "governance.shield_decision")
    conn.execute(text("SET LOCAL ROLE utinix_worker"))
    conn.execute(text("SAVEPOINT s"))
    with pytest.raises(DBAPIError, match="180-day floor"):
        conn.execute(text("SELECT ops.drop_month_partitions_before("
                          "'governance.shield_decision', current_date - 30)"))  # fmt: skip
    conn.execute(text("ROLLBACK TO SAVEPOINT s"))
    dropped = conn.execute(
        text("SELECT ops.drop_month_partitions_before('governance.shield_decision', "
             "current_date - 365)")
    ).scalar_one()  # fmt: skip
    assert dropped >= 1
    conn.execute(text("RESET ROLE"))  # the worker cannot see the governance catalog
    left = partitions(conn, "governance.shield_decision")
    assert name not in left
    assert "governance.shield_decision_default" in left


def test_default_partition_rows_are_counted(conn: Connection) -> None:
    far = TODAY.replace(day=1) + timedelta(days=3650)
    conn.execute(text("SET LOCAL ROLE utinix_api"))
    conn.execute(text("SELECT ops.set_request_context(:o, :u, '{}', '{}')"),
                 {"o": uuid.uuid4(), "u": uuid.uuid4()})  # fmt: skip
    org = conn.execute(text("SELECT ops.current_org()")).scalar_one()
    conn.execute(
        text("INSERT INTO governance.shield_decision (org_id, at, request_id, stage, rule, "
             "action, mode) VALUES (:o, :at, :r, 'ingress', 'pii.phone', 'mask', 'enforce')"),
        {"o": org, "at": far, "r": uuid.uuid4()},
    )  # fmt: skip
    conn.execute(text("RESET ROLE"))
    conn.execute(text("SET LOCAL ROLE utinix_worker"))
    count = conn.execute(
        text("SELECT ops.default_partition_rows('governance.shield_decision')")
    ).scalar_one()
    assert count >= 1


def test_unlisted_tables_are_refused(conn: Connection) -> None:
    conn.execute(text("SET LOCAL ROLE utinix_worker"))
    with pytest.raises(DBAPIError, match="not allowed"):
        conn.execute(text("SELECT ops.drop_month_partitions_before('knowledge.chunk', "
                          "current_date - 400)"))  # fmt: skip
