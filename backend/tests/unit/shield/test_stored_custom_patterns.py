"""Stored custom patterns (AD-SF-06, #779): the policy value ``shield.custom_patterns``, its
Policy validator, and the refresher that loads the approved set into every API process.

Only ``governance.apply_change_request()`` writes that row, after four-eyes approval (I-9); here
``FakePolicy`` stands in for an applied ChangeRequest. Every number is made up.
"""

from __future__ import annotations

from typing import cast

import pytest

from utinix.policy.api import (
    SHIELD_CUSTOM_PATTERNS,
    PolicyPatternSource,
    PolicyValueInvalid,
    validate_custom_patterns,
)
from utinix.policy.fakes import FakePolicy
from utinix.shield.api import (
    CustomPattern,
    CustomPatternRegistry,
    CustomPatternSet,
    PatternRefresher,
    PatternValueError,
    PiiAction,
    set_from_value,
    set_to_value,
)
from utinix.shield.fakes import FakePatternSource

STAFF = CustomPattern(
    "staff",
    "EMPLOYEE_NO",
    r"\bEMP[0-9]{6}\b",
    keep_last=2,
    should_match=("EMP000001",),
    should_not_match=("EMP12",),
    answer=PiiAction.BLOCK,
    name="Employee number",
)
QUESTION = "my id is EMP000123, how much leave do I have?"


def _value(version: int = 1, *patterns: CustomPattern) -> dict[str, object]:
    return set_to_value(CustomPatternSet(version, patterns or (STAFF,)))


_ROW = cast("list[dict[str, object]]", _value()["patterns"])[0]


def test_the_value_round_trips_and_keeps_the_display_name() -> None:
    value = _value(3)
    assert value["patterns"] == [
        {
            "id": "staff",
            "name": "Employee number",
            "label": "EMPLOYEE_NO",
            "regex": r"\bEMP[0-9]{6}\b",
            "keepLast": 2,
            "shouldMatch": ["EMP000001"],
            "shouldNotMatch": ["EMP12"],
            "inPrompts": "mask",
            "inAnswers": "block",
            "inLogs": "mask",
        }
    ]
    assert set_from_value(value) == CustomPatternSet(3, (STAFF,))
    assert STAFF.display_name == "Employee number"
    assert CustomPattern("x1", "X_ID", "X[0-9]{4}").display_name == "X_ID"


@pytest.mark.parametrize(
    ("change", "code"),
    [
        ({"version": 0}, "set:bad_shape"),
        ({"extra": 1}, "set:bad_shape"),
        ({"patterns": "staff"}, "set:bad_shape"),
        ({"patterns": [{"id": "staff"}]}, "#1:bad_keys"),
        ({"patterns": [{**_ROW, "keepLast": "2"}]}, "#1:bad_type"),
        ({"patterns": [{**_ROW, "inLogs": "allow"}]}, "staff:log_action_not_allowed"),
        ({"patterns": [{**_ROW, "inAnswers": "tokenise"}]}, "#1:bad_action"),
        ({"patterns": [{**_ROW, "name": "x" * 61}]}, "staff:bad_name"),
        ({"patterns": [{**_ROW, "shouldMatch": ["EMP1"]}]}, "staff:example_not_matched"),
    ],
)
def test_a_value_shield_would_refuse_is_never_read(change: dict[str, object], code: str) -> None:
    with pytest.raises(PatternValueError) as error:
        set_from_value({**_value(), **change})
    assert code in error.value.codes
    with pytest.raises(PolicyValueInvalid) as invalid:
        validate_custom_patterns({**_value(), **change})
    assert code in str(invalid.value)
    for secret in ("EMP0", "Employee", r"\b"):  # codes only, never the content (I-1)
        assert secret not in str(error.value)
        assert secret not in str(invalid.value)


async def test_policy_reads_the_stored_set_and_none_while_unset() -> None:
    assert await PolicyPatternSource(FakePolicy()).read() is None
    policy = FakePolicy({(SHIELD_CUSTOM_PATTERNS, "org"): _value(2)})
    assert await PolicyPatternSource(policy).read() == _value(2)
    policy.store.values[(SHIELD_CUSTOM_PATTERNS, "org")] = {"version": 2}
    with pytest.raises(PolicyValueInvalid):
        await PolicyPatternSource(policy).read()


async def test_an_approved_set_goes_live_and_masks_and_blocks() -> None:
    registry = CustomPatternRegistry()
    refresher = PatternRefresher(FakePatternSource(_value(1)), _registry=registry)
    assert registry.mask(QUESTION, "prompt") == QUESTION
    assert await refresher.refresh() == "published"
    assert (
        registry.mask(QUESTION, "prompt")
        == "my id is [EMPLOYEE_NO ending 23], how much leave do I have?"
    )
    assert registry.blocked("EMP000123 has 12 days", "answer") == ("staff",)


async def test_only_a_newer_version_replaces_the_live_set() -> None:
    source = FakePatternSource(_value(2))
    registry = CustomPatternRegistry()
    refresher = PatternRefresher(source, _registry=registry)
    assert await refresher.refresh() == "published"
    assert await refresher.refresh() == "unchanged"
    source.value = set_to_value(CustomPatternSet(1))
    assert await refresher.refresh() == "unchanged"
    source.value = set_to_value(CustomPatternSet(3))  # the pattern removed by a later change
    assert await refresher.refresh() == "published"
    assert registry.mask(QUESTION, "prompt") == QUESTION


async def test_an_outage_or_a_bad_row_keeps_the_last_good_set() -> None:
    source = FakePatternSource(_value(1))
    registry = CustomPatternRegistry()
    refresher = PatternRefresher(source, _registry=registry)
    await refresher.refresh()
    source.down = True
    assert await refresher.refresh() == "unavailable"
    source.down, source.value = False, {**_value(2), "patterns": [{"id": "staff"}]}
    assert await refresher.refresh() == "invalid:#1:bad_keys"
    assert registry.live is not None
    assert registry.live.version == 1
    assert "[EMPLOYEE_NO" in registry.mask(QUESTION, "prompt")


async def test_nothing_is_published_while_no_change_request_has_set_it() -> None:
    registry = CustomPatternRegistry()
    refresher = PatternRefresher(FakePatternSource(None), _registry=registry)
    assert await refresher.refresh() == "unset"
    assert registry.live is None


async def test_a_refused_policy_row_is_reported_without_its_content() -> None:
    policy = FakePolicy({(SHIELD_CUSTOM_PATTERNS, "org"): {"version": 1}})
    refresher = PatternRefresher(PolicyPatternSource(policy), _registry=CustomPatternRegistry())
    assert await refresher.refresh() == "invalid:policy"
