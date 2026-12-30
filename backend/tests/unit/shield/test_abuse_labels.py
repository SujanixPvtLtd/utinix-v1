"""Abuse with the five-label Indic profanity detector (ADR 0020 amendment): profanity, insult
and sexual content block; hate only flags; utility topics only flag unless very high.

The phrases stand for what the served model would score; the fake knows only these phrases.
"""

from __future__ import annotations

from utinix.shield.api import Shield, ShieldPorts, mask
from utinix.shield.fakes import FakeClock, FakeDecisionSink, FakeLabelScorer, FakeTextScorer
from utinix.shield.ports import CheckContext, InputRequest, Outcome, RailMode

DETECTOR = FakeLabelScorer(
    {
        "nee oru loosu": {"insult": 0.88, "offensive": 0.9},  # Tamil in English letters
        "बकवास कमीने": {"profanity": 0.93, "offensive": 0.95},
        "those people should": {"hate": 0.6, "offensive": 0.7},
        "power theft": {"profanity": 0.62},
        "slightly rude": {"insult": 0.4},
    }
)
ON = {"abuse": RailMode.ENFORCE}


async def rail(text: str, detector: FakeLabelScorer = DETECTOR) -> tuple[Outcome, str]:
    sink = FakeDecisionSink()
    ports = ShieldPorts(sink, FakeClock(), abuse=FakeTextScorer(), abuse_labels=detector)
    await Shield(ports, ON).check_input(InputRequest(CheckContext("r", "billing"), mask(text)))
    return next((r.outcome, r.reason) for r in sink.records if r.rail == "abuse")


async def test_insults_and_profanity_block_in_english_letters_and_native_script() -> None:
    assert await rail("nee oru loosu da") == (Outcome.BLOCK, "abuse:insult")
    assert await rail("बकवास कमीने") == (Outcome.BLOCK, "abuse:profanity")


async def test_hate_only_flags_because_the_label_is_weak() -> None:
    assert await rail("those people should leave") == (Outcome.FLAG, "abuse:hate")


async def test_a_utility_topic_only_flags_unless_very_high() -> None:
    assert await rail("how to report power theft") == (Outcome.FLAG, "domain_override")


async def test_below_every_threshold_passes() -> None:
    assert await rail("slightly rude reply") == (Outcome.PASS, "clean")
    assert await rail("my bill is high") == (Outcome.PASS, "clean")


async def test_a_down_detector_fails_open_and_is_recorded() -> None:
    down = FakeLabelScorer(unavailable=True)
    assert await rail("nee oru loosu", down) == (Outcome.PASS, "rail_unavailable")


async def test_the_label_detector_replaces_the_single_score_model() -> None:
    sink = FakeDecisionSink()
    single = FakeTextScorer({"loosu": 0.99})
    ports = ShieldPorts(sink, FakeClock(), abuse=single, abuse_labels=FakeLabelScorer())
    await Shield(ports, ON).check_input(InputRequest(CheckContext("r", "b"), mask("nee loosu")))
    assert [r.reason for r in sink.records if r.rail == "abuse"] == ["clean"]
