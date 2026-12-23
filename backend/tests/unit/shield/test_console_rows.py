"""Rows for the console's Checks and Personal data tables, built from Shield's own rails, modes,
decision counts and masker, so the admin API cannot drift from what Shield does (AD-SF-02,
AD-SF-04)."""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime

from utinix.shield.api import (
    CheckId,
    Shield,
    ShieldPorts,
    pii_rows,
    summarise,
)
from utinix.shield.fakes import FakeClock, FakeDecisionSink, FakeTextScorer
from utinix.shield.ports import DecisionRecord, IdentifierKind, Outcome, RailMode, Stage

K = IdentifierKind
RECORD = DecisionRecord(
    datetime(2026, 1, 1, tzinfo=UTC), "r1", "a", Stage.INPUT, "injection", "v1.0",
    RailMode.ENFORCE, Outcome.BLOCK, "injection_score", 0.9, 1.0,
)  # fmt: skip


def _shield(
    injection: FakeTextScorer | None = None, modes: dict[str, RailMode] | None = None
) -> Shield:
    return Shield(ShieldPorts(FakeDecisionSink(), FakeClock(), injection=injection), modes=modes)


def test_check_rows_keep_the_console_wording_and_order() -> None:
    rows = _shield().check_rows()
    assert [r.id for r in rows] == list(CheckId)
    injection = rows[0]
    assert (injection.check, injection.where, injection.on_failure) == (
        "Injection and jailbreak",
        "input",
        "Block",
    )
    assert injection.catches.startswith("Hidden instructions")


def test_check_rows_show_the_real_mode() -> None:
    """Enforce, Monitor (shadow) or Off: what Shield runs, not what the mockup shows."""
    shield = _shield(injection=FakeTextScorer())
    rows = {r.id: r for r in shield.check_rows()}
    assert rows[CheckId.INJECTION].mode == "Monitor"
    assert rows[CheckId.PERSONAL_DATA_IN].mode == "Enforce"
    assert rows[CheckId.ABUSE].mode == "Off"  # no abuse model wired
    on = _shield(FakeTextScorer(), {"injection": RailMode.ENFORCE})
    assert {r.id: r for r in on.check_rows()}[CheckId.INJECTION].mode == "Enforce"


def test_check_rows_carry_the_highest_rail_version() -> None:
    rows = {r.id: r for r in _shield(injection=FakeTextScorer()).check_rows()}
    assert rows[CheckId.INJECTION].rule_version == "v1.0"
    assert rows[CheckId.ABUSE].rule_version == ""  # nothing runs, so no version


def test_check_rows_count_enforced_and_shadow_hits() -> None:
    records = [
        RECORD,
        replace(RECORD, request_id="r2"),
        replace(RECORD, rail="tier0.phone", outcome=Outcome.REDACT, reason="masked:phone"),
        replace(RECORD, rail="output_safety", mode=RailMode.SHADOW, reason="output_safety_score"),
        replace(RECORD, rail="abuse", outcome=Outcome.PASS, reason="clean"),
    ]
    rows = {r.id: r for r in _shield().check_rows(summarise(records))}
    assert rows[CheckId.INJECTION].hits_24h == 2
    assert rows[CheckId.PERSONAL_DATA_IN].hits_24h == 1
    assert rows[CheckId.SAFE_LANGUAGE].hits_24h == 1
    assert rows[CheckId.ABUSE].hits_24h == 0
    assert all(r.hits_24h == 0 for r in _shield().check_rows())


def test_summary_counts_distinct_requests() -> None:
    records = [RECORD, replace(RECORD, rail="tier0.phone"), replace(RECORD, request_id="r2")]
    assert summarise(records).requests == 2


def test_pii_rows_follow_the_policy_and_mask_the_example_with_the_real_masker() -> None:
    rows = {r.kind: r for r in pii_rows()}
    assert list(rows) == list(K)  # every identifier, Name and Long number included
    aadhaar = rows[K.AADHAAR]
    assert (aadhaar.identifier, aadhaar.prompts, aadhaar.answers, aadhaar.logs) == (
        "Aadhaar number",
        "Mask",
        "Mask",
        "Mask",
    )
    assert aadhaar.example_after_masking == "XXXX XXXX 2346"
    assert rows[K.BANK_ACCOUNT].answers == "Block"
    assert rows[K.EMAIL].prompts == "Allow internal"
    assert rows[K.ADDRESS].answers == "Show to permitted"
    assert rows[K.IFSC].example_after_masking == "SBIN0XXXXXX"


def test_pii_rows_never_show_a_reversible_or_long_mask() -> None:
    """I-6 / ADR 0007: consumer numbers are masked everywhere, never tokenised, and a mask keeps
    at most the last four characters."""
    rows = {r.kind: r for r in pii_rows()}
    consumer = rows[K.CONSUMER_NUMBER]
    assert (consumer.prompts, consumer.answers, consumer.logs) == ("Mask", "Mask", "Mask")
    assert consumer.example_after_masking == "XXXXX6789"
    assert rows[K.VOTER_ID].example_after_masking == "XXXXXX4567"
    assert rows[K.PHONE].example_after_masking == "XXXXXX0219"
    assert all("token" not in r.example_after_masking.lower() for r in rows.values())
