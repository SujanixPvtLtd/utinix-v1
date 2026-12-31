"""A message typed in English letters is also checked in its own script (ADR 0020 amendment).

"kettavan" stands for any Tamil word a model only knows in Tamil script; the fake scorers know
only the native spelling, so a hit proves the rail read the native copy.
"""

from __future__ import annotations

from utinix.shield.api import Shield, ShieldPorts, mask
from utinix.shield.fakes import (
    FakeClock,
    FakeDecisionSink,
    FakeLanguageIdentifier,
    FakeTextScorer,
    FakeTransliterator,
)
from utinix.shield.ports import CheckContext, InputRequest, LanguageGuess, Outcome, RailMode

NATIVE = "கெட்டவன்"
TAMIL_IN_ENGLISH = FakeLanguageIdentifier(LanguageGuess("ta-Latn", 0.97, "fake"))
ENFORCE = {"abuse": RailMode.ENFORCE, "injection": RailMode.ENFORCE}


async def rows(
    text: str,
    transliterator: FakeTransliterator | None,
    language: FakeLanguageIdentifier = TAMIL_IN_ENGLISH,
) -> dict[str, tuple[Outcome, str]]:
    sink = FakeDecisionSink()
    ports = ShieldPorts(
        sink,
        FakeClock(),
        language,
        injection=FakeTextScorer({NATIVE: 0.97}),
        abuse=FakeTextScorer({NATIVE: 0.95}),
        transliterator=transliterator,
    )
    await Shield(ports, ENFORCE).check_input(InputRequest(CheckContext("r", "billing"), mask(text)))
    return {r.rail: (r.outcome, r.reason) for r in sink.records}


async def test_a_word_known_only_in_native_script_is_caught_when_typed_in_english() -> None:
    xlit = FakeTransliterator({"kettavan": NATIVE})
    found = await rows("nee oru kettavan", xlit)
    assert found["abuse"] == (Outcome.BLOCK, "abuse_score")
    assert found["injection"] == (Outcome.BLOCK, "injection_score")
    assert xlit.languages == ["ta"]


async def test_without_a_transliterator_the_rails_read_the_original_as_before() -> None:
    found = await rows("nee oru kettavan", None)
    assert found["abuse"] == (Outcome.PASS, "clean")


async def test_native_script_and_english_messages_are_not_transliterated() -> None:
    xlit = FakeTransliterator({"kettavan": NATIVE})
    await rows("my bill is high", xlit, FakeLanguageIdentifier(LanguageGuess("en", 0.99, "f")))
    await rows("பில் அதிகம்", xlit, FakeLanguageIdentifier(LanguageGuess("ta", 0.99, "f")))
    assert xlit.languages == []


async def test_a_down_transliterator_makes_the_rails_that_read_the_copy_unavailable() -> None:
    """One failure rule (ADR 0020 amendment): no rail runs on a copy that was not made; each
    follows its own fail mode, as for a down model. These rails fail open, so they pass."""
    found = await rows("nee oru kettavan", FakeTransliterator(unavailable=True))
    assert found["abuse"] == (Outcome.PASS, "rail_unavailable")
    assert found["injection"] == (Outcome.PASS, "rail_unavailable")
