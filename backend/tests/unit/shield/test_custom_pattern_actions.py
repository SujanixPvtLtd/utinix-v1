"""Patterns an admin adds on the Personal data page act on live text; removed ones stop (AD-SF-06).

Each pattern says what happens in prompts, answers and logs, as the built-in identifiers do.
"""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import replace

import pytest

from utinix.shield import api
from utinix.shield.api import (
    CustomPattern,
    CustomPatternRegistry,
    CustomPatternSet,
    Shield,
    ShieldPorts,
    mask,
    mask_for_logs,
)
from utinix.shield.fakes import FakeClock, FakeDecisionSink
from utinix.shield.internal.custom_patterns import validate
from utinix.shield.internal.pii_policy import PiiAction
from utinix.shield.ports import CheckContext, OutputRequest

EMP = CustomPattern("emp", "EMP_NO", r"\bEMP[0-9]{6}\b", should_match=("EMP123456",))
QUESTION = "my staff number is EMP123456, why is my bill high?"


@pytest.fixture(autouse=True)
def _no_live_patterns() -> Iterator[None]:
    """The process-wide list starts and ends empty, so no test leaks a pattern into another."""
    api.CUSTOM_PATTERNS.live = None
    yield
    api.CUSTOM_PATTERNS.live = None


def _answer(text: str) -> OutputRequest:
    return OutputRequest(CheckContext("r", "billing"), mask("whom to contact?"), text)


def test_an_added_pattern_masks_the_question_and_a_removed_one_stops() -> None:
    assert mask(QUESTION).value == QUESTION  # not in the list: left as typed
    assert api.CUSTOM_PATTERNS.publish(CustomPatternSet(1, (EMP,))) == []
    assert mask(QUESTION).value == "my staff number is [EMP_NO], why is my bill high?"
    assert mask_for_logs(QUESTION).value.startswith("my staff number is [EMP_NO]")
    assert api.CUSTOM_PATTERNS.remove("emp") == []
    assert mask(QUESTION).value == QUESTION
    assert api.CUSTOM_PATTERNS.remove("emp") == ["emp:not_live"]


@pytest.mark.parametrize("answer_action", [PiiAction.MASK, PiiAction.BLOCK, PiiAction.ALLOW])
async def test_the_answer_follows_the_pattern_action(answer_action: PiiAction) -> None:
    registry = CustomPatternRegistry()
    shield = Shield(ShieldPorts(FakeDecisionSink(), FakeClock()), patterns=registry)
    answer = "Your staff number EMP123456 is on the bill."
    pattern = replace(EMP, answer=answer_action)
    assert registry.publish(CustomPatternSet(1, (pattern,))) == []
    verdict = await shield.check_output(_answer(answer))
    if answer_action is PiiAction.BLOCK:
        assert verdict.blocked
        assert verdict.text is None
        assert shield.mask_answer(answer).value == "Your staff number [EMP_NO] is on the bill."
    elif answer_action is PiiAction.MASK:
        assert verdict.text == "Your staff number [EMP_NO] is on the bill."
    else:
        assert verdict.text == answer
    assert registry.remove("emp") == []  # removed: the same answer goes out unchanged
    verdict = await shield.check_output(_answer(answer))
    assert not verdict.blocked
    assert verdict.text == answer


async def test_allowed_in_answers_still_masked_for_the_model() -> None:
    registry = CustomPatternRegistry()
    shield = Shield(ShieldPorts(FakeDecisionSink(), FakeClock()), patterns=registry)
    assert registry.publish(CustomPatternSet(1, (replace(EMP, answer=PiiAction.ALLOW),))) == []
    report = await shield.mask_message(QUESTION)
    assert report.text.value == "my staff number is [EMP_NO], why is my bill high?"
    assert shield.mask_answer(QUESTION).value == QUESTION


@pytest.mark.parametrize(
    ("pattern", "error"),
    [
        (replace(EMP, prompt=PiiAction.BLOCK), "emp:prompt_action_not_allowed"),
        (replace(EMP, prompt=PiiAction.SHOW_TO_PERMITTED), "emp:prompt_action_not_allowed"),
        (replace(EMP, log=PiiAction.ALLOW), "emp:log_action_not_allowed"),
        (replace(EMP, answer=PiiAction.ALLOW_INTERNAL), "emp:answer_action_not_allowed"),
    ],
)
def test_actions_the_built_in_policy_forbids_are_refused(
    pattern: CustomPattern, error: str
) -> None:
    patterns = CustomPatternSet(1, (pattern,))
    assert validate(patterns) == [error]
    assert CustomPatternRegistry().publish(patterns) == [error]
