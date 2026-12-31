"""Every text Shield shows a user resolves in each of the 23 languages (ADR 0034)."""

from __future__ import annotations

import unicodedata

import pytest

from utinix.shield.internal import languages, messages
from utinix.shield.internal.india_policy import message
from utinix.shield.ports import Outcome

SCHEDULED_22 = {
    "as", "bn", "brx", "doi", "gu", "hi", "kn", "ks", "kok", "mai", "ml",
    "mni", "mr", "ne", "or", "pa", "sa", "sat", "sd", "ta", "te", "ur",
}  # fmt: skip
SCRIPT_OF = {
    "as": "BENGALI", "bn": "BENGALI", "gu": "GUJARATI", "hi": "DEVANAGARI", "kn": "KANNADA",
    "ml": "MALAYALAM", "mr": "DEVANAGARI", "ne": "DEVANAGARI", "or": "ORIYA", "pa": "GURMUKHI",
    "ta": "TAMIL", "te": "TELUGU", "ur": "ARABIC",
}  # fmt: skip


@pytest.mark.parametrize("name", sorted(messages.ALL))
def test_every_message_has_only_registry_keys_and_english(name: str) -> None:
    keys = set(messages.ALL[name])
    assert "en" in keys
    assert keys - {"hi-Latn"} <= set(languages.BY_CODE)


@pytest.mark.parametrize("name", sorted(messages.ALL))
@pytest.mark.parametrize("code", sorted(SCHEDULED_22))
def test_every_language_gets_its_own_text_or_its_named_fallback(name: str, code: str) -> None:
    texts = messages.ALL[name]
    fallback = languages.BY_CODE[code].fallback
    want = texts[code] if code in texts else texts[fallback or "missing"]
    assert languages.pick(texts, code) == want
    assert languages.pick(texts, f"{code}-Latn") == texts.get(f"{code}-Latn", want)


def test_a_fallback_language_always_has_its_own_text() -> None:
    fallbacks = {lang.fallback for lang in languages.LANGUAGES if lang.fallback}
    for texts in messages.ALL.values():
        assert fallbacks <= set(texts)


def _scripts(text: str) -> set[str]:
    return {unicodedata.name(ch).split()[0] for ch in text if ch.isalpha()}


@pytest.mark.parametrize("name", sorted(messages.ALL))
@pytest.mark.parametrize(("code", "script"), sorted(SCRIPT_OF.items()))
def test_each_translation_is_written_in_its_own_script(name: str, code: str, script: str) -> None:
    assert _scripts(messages.ALL[name][code]) == {script}


@pytest.mark.parametrize("code", sorted(SCHEDULED_22 | {"en", "hi-Latn"}))
def test_the_crisis_text_carries_the_helpline_in_every_language(code: str) -> None:
    assert "14416" in (message(Outcome.HANDOVER, code) or "")


@pytest.mark.parametrize(
    ("code", "starts"),
    [
        ("hi", "मैं इसमें"),
        ("hi-Latn", "Main is mein"),
        ("mai", "मैं इसमें"),  # Maithili reads Hindi until it has its own text
        ("kok", "मी यात"),  # Konkani reads Marathi
        ("ks", "میں اس"),  # Kashmiri reads Urdu
        ("sat", "I can't"),  # Santali: English until a native speaker writes it
        ("or-Latn", "ମୁଁ ଏଥିରେ"),
        (None, "I can't"),
        ("fr", "I can't"),
    ],
)
def test_block_message_follows_the_language(code: str | None, starts: str) -> None:
    assert (message(Outcome.BLOCK, code) or "").startswith(starts)
