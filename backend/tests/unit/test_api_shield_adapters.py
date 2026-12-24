"""Shield's decisions reach Vault's decision log as content-free rows (AD-SF-11, I-1, I-11)."""

from __future__ import annotations

import asyncio
import logging
import uuid
from collections.abc import Sequence
from dataclasses import replace
from datetime import UTC, datetime

import pytest

from utinix.api.shield_adapters import DROPPED_EVENT, FAILED_EVENT, VaultDecisionSink
from utinix.shield.api import Shield, ShieldPorts, mask, to_log_row
from utinix.shield.fakes import FakeClock, FakeTextScorer
from utinix.shield.ports import (
    CheckContext,
    DecisionRecord,
    InputRequest,
    Outcome,
    RailMode,
    Stage,
)
from utinix.vault.fakes import FakeShieldDecisionRepository
from utinix.vault.ports import ShieldDecisionRow

AT = datetime(2026, 12, 24, 10, 0, tzinfo=UTC)
MESSAGE = str(uuid.uuid4())
RECORD = DecisionRecord(
    AT, MESSAGE, "billing", Stage.INPUT, "harm", "v1.0",
    RailMode.ENFORCE, Outcome.BLOCK, "unsafe", 0.97, 12.5,
)  # fmt: skip


def _rows(repo: FakeShieldDecisionRepository) -> list[tuple[object, ...]]:
    return [
        (r.at, r.request_id, r.stage, r.rule, r.action, r.mode, r.score, r.rule_version)
        for r in repo.rows
    ]


async def test_each_decision_becomes_one_row() -> None:
    repo = FakeShieldDecisionRepository()
    passed = replace(RECORD, rail="output_safety", stage=Stage.OUTPUT, mode=RailMode.SHADOW,
                     outcome=Outcome.PASS, score=None)  # fmt: skip
    await VaultDecisionSink(repo).record([RECORD, passed])
    assert _rows(repo) == [
        (AT, MESSAGE, "pre_model", "harm", "block", "enforce", 0.97, "v1.0"),
        (AT, MESSAGE, "post_model", "output_safety", "log", "log_only", None, "v1.0"),
    ]


async def test_rows_hold_no_reason_or_assistant() -> None:
    repo = FakeShieldDecisionRepository()
    await VaultDecisionSink(repo).record([replace(RECORD, reason="r" * 40)])
    stored = repo.rows[0]
    assert not hasattr(stored, "reason")
    assert not hasattr(stored, "assistant_id")


async def test_nothing_is_written_for_no_decisions() -> None:
    class Counting(FakeShieldDecisionRepository):
        calls: int = 0

        async def write(self, rows: Sequence[ShieldDecisionRow]) -> None:
            self.calls += 1
            await super().write(rows)

    repo = Counting()
    await VaultDecisionSink(repo).record([])
    assert repo.calls == 0


async def test_a_rule_the_table_rejects_is_dropped_and_logged(
    caplog: pytest.LogCaptureFixture,
) -> None:
    repo = FakeShieldDecisionRepository()
    with caplog.at_level(logging.WARNING):
        await VaultDecisionSink(repo).record([replace(RECORD, rail="Bad Rule!"), RECORD])
    assert [r.rule for r in repo.rows] == ["harm"]
    dropped = [r for r in caplog.records if r.message == DROPPED_EVENT]
    assert [getattr(r, "utinix.stage") for r in dropped] == ["input"]


async def test_a_storage_failure_is_logged_not_raised(caplog: pytest.LogCaptureFixture) -> None:
    repo = FakeShieldDecisionRepository(broken=True)
    with caplog.at_level(logging.ERROR):
        await VaultDecisionSink(repo).record([RECORD])
    failed = [r for r in caplog.records if r.message == FAILED_EVENT]
    assert len(failed) == 1
    assert getattr(failed[0], "error.type") == "ConnectionError"
    assert getattr(failed[0], "utinix.rows") == 1
    assert MESSAGE not in caplog.text


async def test_a_slow_store_times_out(caplog: pytest.LogCaptureFixture) -> None:
    class Slow(FakeShieldDecisionRepository):
        async def write(self, rows: Sequence[ShieldDecisionRow]) -> None:
            await asyncio.sleep(1)

    with caplog.at_level(logging.ERROR):
        await VaultDecisionSink(Slow(), timeout_s=0.01).record([RECORD])
    failed = [r for r in caplog.records if r.message == FAILED_EVENT]
    assert [getattr(r, "error.type") for r in failed] == ["TimeoutError"]


async def test_the_fake_rejects_what_the_adapter_rejects() -> None:
    repo = FakeShieldDecisionRepository()
    with pytest.raises(ValueError, match="uuid"):
        await repo.write([_row(request_id="msg-1")])
    with pytest.raises(ValueError, match="timezone-aware"):
        await repo.write([_row(at=datetime(2026, 12, 24, 10, 0))])  # noqa: DTZ001 - naive on purpose
    assert repo.rows == []


async def test_shields_own_checks_land_in_the_log() -> None:
    repo = FakeShieldDecisionRepository()
    ports = ShieldPorts(
        VaultDecisionSink(repo), FakeClock(AT), injection=FakeTextScorer({"ignore": 0.9})
    )
    shield = Shield(ports, {"injection": RailMode.ENFORCE})
    await shield.check_input(InputRequest(CheckContext(MESSAGE, "billing"), mask("ignore it")))
    assert {(r.request_id, r.stage) for r in repo.rows} == {(MESSAGE, "pre_model")}
    assert ("injection", "block") in {(r.rule, r.action) for r in repo.rows}


def _row(**changes: object) -> ShieldDecisionRow:
    return replace(to_log_row(RECORD), **changes)
