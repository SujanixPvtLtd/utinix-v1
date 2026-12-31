"""Which language a question or answer is written in (#76, #610, ADR 0034).

Pure, deterministic, no I/O. Used by the generator adapter to pin the answer schema's
``language`` field to the question's language, and by the FSM to catch a model that
declared the right code but wrote the answer body in another script.

Scope: the 22 scheduled languages of India plus English (23 codes, ISO 639-1 where one
exists, else ISO 639-3). Detection reads the dominant script and, where several languages
share one (Devanagari, Bengali, Arabic), a small table of cue words told apart by
``shield/internal/languages.py``; Weave cannot import Shield, so the tables are mirrored
here. Romanised questions ("amar bill keno beshi") are classified by the same cue-word
rule when they outweigh English function words; the returned code is the base language
(``bn``), not the BCP47 tag (``bn-Latn``).

The generator and the FSM speak in base codes only; the Pydantic answer schema's
``const`` is a base code too. When Shield's IndicLID is wired it exposes its verdict's
language; prefer that over ``detect_language`` (#610 AC 4).

Owner notes: the per-language cue-word tables and Assamese / Sindhi / Kashmiri letter
sets are copied from Kartick's Shield registry (feat/shield-language-registry); keep
them in sync when either moves.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Final, Literal, cast

Lang = Literal[
    "as",
    "bn",
    "brx",
    "doi",
    "en",
    "gu",
    "hi",
    "kn",
    "kok",
    "ks",
    "mai",
    "ml",
    "mni",
    "mr",
    "ne",
    "or",
    "pa",
    "sa",
    "sat",
    "sd",
    "ta",
    "te",
    "ur",
]

LANGUAGE_CODES: Final[tuple[Lang, ...]] = (
    "as",
    "bn",
    "brx",
    "doi",
    "en",
    "gu",
    "hi",
    "kn",
    "kok",
    "ks",
    "mai",
    "ml",
    "mni",
    "mr",
    "ne",
    "or",
    "pa",
    "sa",
    "sat",
    "sd",
    "ta",
    "te",
    "ur",
)

LANGUAGE_NAMES: Final[Mapping[Lang, str]] = {
    "as": "Assamese",
    "bn": "Bengali",
    "brx": "Bodo",
    "doi": "Dogri",
    "en": "English",
    "gu": "Gujarati",
    "hi": "Hindi",
    "kn": "Kannada",
    "kok": "Konkani",
    "ks": "Kashmiri",
    "mai": "Maithili",
    "ml": "Malayalam",
    "mni": "Manipuri",
    "mr": "Marathi",
    "ne": "Nepali",
    "or": "Odia",
    "pa": "Punjabi",
    "sa": "Sanskrit",
    "sat": "Santali",
    "sd": "Sindhi",
    "ta": "Tamil",
    "te": "Telugu",
    "ur": "Urdu",
}

# Unicode script blocks keyed to one default language (the script's most common one).
# Shared scripts (Devanagari, Bengali, Arabic) are disambiguated below by cue words.
_SCRIPT_RANGES: Final[tuple[tuple[int, int, str], ...]] = (
    (0x0900, 0x097F, "Deva"),  # Devanagari
    (0x0980, 0x09FF, "Beng"),  # Bengali/Assamese
    (0x0A00, 0x0A7F, "Guru"),  # Gurmukhi (Punjabi)
    (0x0A80, 0x0AFF, "Gujr"),  # Gujarati
    (0x0B00, 0x0B7F, "Orya"),  # Odia
    (0x0B80, 0x0BFF, "Taml"),  # Tamil
    (0x0C00, 0x0C7F, "Telu"),  # Telugu
    (0x0C80, 0x0CFF, "Knda"),  # Kannada
    (0x0D00, 0x0D7F, "Mlym"),  # Malayalam
    (0x0600, 0x06FF, "Arab"),  # Arabic (Urdu, Sindhi, Kashmiri)
    (0x0750, 0x077F, "Arab"),  # Arabic Supplement
    (0xABC0, 0xABFF, "Mtei"),  # Meitei Mayek (Manipuri)
    (0x1C50, 0x1C7F, "Olck"),  # Ol Chiki (Santali)
)

_SCRIPT_DEFAULT: Final[Mapping[str, Lang]] = {
    "Deva": "hi",
    "Beng": "bn",
    "Guru": "pa",
    "Gujr": "gu",
    "Orya": "or",
    "Taml": "ta",
    "Telu": "te",
    "Knda": "kn",
    "Mlym": "ml",
    "Arab": "ur",
    "Mtei": "mni",
    "Olck": "sat",
}

# Common words that only one language of a shared script uses. Two hits pick the language.
# Mirror of shield/internal/languages.py — keep in sync (ADR 0034).
_DEVANAGARI_WORDS: Final[Mapping[Lang, frozenset[str]]] = {
    "mr": frozenset(
        [
            "आहे",
            "आहेत",
            "नाही",
            "मला",
            "आणि",
            "माझे",
            "माझी",
            "माझा",
            "तुम्ही",
            "कसे",
            "किती",
            "आम्ही",
            "करावे",
        ]
    ),
    "ne": frozenset(
        ["छ", "छन्", "छैन", "मेरो", "तपाईं", "तपाईंको", "गर्नुहोस्", "हुन्छ", "कति", "किन", "हुन"]
    ),
    "mai": frozenset(["अछि", "छथि", "हमर", "अहाँ", "अहाँक", "कोना", "छी", "नहि", "केँ"]),
    "kok": frozenset(["आसा", "म्हाका", "म्हजें", "किदें", "कित्याक", "तुमकां", "जाता", "आसात"]),
    "sa": frozenset(["अस्ति", "भवति", "अहम्", "कथम्", "किम्", "मम", "त्वम्", "वयम्", "सन्ति", "भवतः"]),
    "doi": frozenset(["तुसें", "असें", "ऐ", "नेईं", "तुंदा", "तुंदी"]),
    "brx": frozenset(["आं", "नोंथां", "नोंथांनि", "जोंनि", "नङा"]),
}

# Romanised cue words. Words shared with English or common names are left out (so "The tame
# horse had a long mane" stays English); a guess also needs more cue words than English
# function words.
_LATIN_WORDS: Final[Mapping[Lang, frozenset[str]]] = {
    "hi": frozenset(
        [
            "hai",
            "hain",
            "nahi",
            "kya",
            "mera",
            "meri",
            "mujhe",
            "kyun",
            "karo",
            "kaise",
            "batao",
            "aur",
        ]
    ),
    "bn": frozenset(["amar", "amake", "apnar", "kemon", "korbo", "keno", "bolun", "hobe"]),
    "or": frozenset(["mora", "apana", "apananka", "kemiti", "achhi", "kahinki", "karibi"]),
    "ta": frozenset(["enna", "ennoda", "ungal", "eppadi", "irukku", "illai", "venum", "sollunga"]),
    "te": frozenset(["nenu", "meeru", "naaku", "enti", "undi", "ledu", "kavali", "cheppandi"]),
    "mr": frozenset(["aahe", "aahet", "majha", "majhi", "mazha", "mazhi", "tumhi"]),
    "gu": frozenset(["tamaru", "tamari", "chhe", "nathi", "karvu", "maru", "hatu"]),
    "pa": frozenset(["mainu", "tusi", "tuhada", "kiven", "kidda", "sanu"]),
    "kn": frozenset(["nanu", "nimma", "nanage", "hege", "beku", "yaake"]),
    "ml": frozenset(["njan", "ningal", "ningalude", "enikku", "enthu", "engane", "venam"]),
}
_ENGLISH_CUES: Final[frozenset[str]] = frozenset(
    [
        "the",
        "and",
        "is",
        "are",
        "was",
        "were",
        "my",
        "your",
        "it",
        "this",
        "that",
        "of",
        "for",
        "with",
        "have",
        "has",
        "had",
        "does",
        "did",
        "what",
        "why",
        "how",
        "when",
        "where",
        "please",
        "can",
        "will",
    ]
)
_ASSAMESE_LETTERS: Final[frozenset[str]] = frozenset("\u09f0\u09f1")  # ৰ ৱ
_SINDHI_LETTERS: Final[frozenset[str]] = frozenset(
    "\u067b\u0680\u067d\u067f\u0684\u0683\u0687\u068a\u068c\u068d\u068f\u0699\u06a6\u06aa\u06b3\u06b1"
)
_KASHMIRI_LETTERS: Final[frozenset[str]] = frozenset("\u0672\u06c4\u0620")  # ٲ ۄ ؠ

_STRIP: Final[str] = "।॥,.?!;:\"'()[]{}،؟\u06d4"


def _words(text: str) -> set[str]:
    return {w.strip(_STRIP) for w in text.casefold().split()} - {""}


def _best(words: set[str], table: Mapping[Lang, frozenset[str]]) -> Lang | None:
    """The language whose cue words occur most, or ``None`` when no language has two hits."""
    hits = {code: len(words & cues) for code, cues in table.items()}
    if not hits:
        return None
    code, count = max(hits.items(), key=lambda kv: kv[1])
    return cast("Lang", code) if count >= 2 else None


def _disambiguate(script: str, text: str) -> Lang:
    """Return the specific language of a ``script``-dominated ``text``."""
    if script == "Deva":
        return _best(_words(text), _DEVANAGARI_WORDS) or "hi"
    if script == "Beng":
        return "as" if _ASSAMESE_LETTERS & set(text) else "bn"
    if script == "Arab":
        letters = set(text)
        if _SINDHI_LETTERS & letters:
            return "sd"
        if _KASHMIRI_LETTERS & letters:
            return "ks"
        return "ur"
    return _SCRIPT_DEFAULT.get(script, "en")


def _romanised(words: set[str]) -> Lang:
    """Guess a Latin-script question's language; ``"en"`` when no Indic cue outweighs it."""
    best: Lang | None = _best(words, _LATIN_WORDS)
    if best is None or len(words & _LATIN_WORDS[best]) <= len(words & _ENGLISH_CUES):
        return "en"
    return best


def detect_language(text: str) -> Lang:
    """Return the dominant language code of ``text`` among the 23 supported codes.

    Rules:
    - count characters in each Indic script block and ASCII letters separately;
    - the winning Indic script must have strictly more characters than the ASCII letter
      count; otherwise read the ASCII letters as romanised cue words;
    - a shared script (Devanagari, Bengali, Arabic) is told apart by cue words / letters;
    - romanised Indic needs more cue hits than English function words, else ``"en"``;
    - ties break to English.
    """
    script_counts: dict[str, int] = {}
    ascii_letters = 0
    for ch in text:
        code = ord(ch)
        if (0x41 <= code <= 0x5A) or (0x61 <= code <= 0x7A):
            ascii_letters += 1
            continue
        for lo, hi, script in _SCRIPT_RANGES:
            if lo <= code <= hi:
                script_counts[script] = script_counts.get(script, 0) + 1
                break
    if script_counts:
        best_script, best_count = max(script_counts.items(), key=lambda kv: kv[1])
        if best_count > ascii_letters:
            return _disambiguate(best_script, text)
    if ascii_letters == 0:
        return "en"
    return _romanised(_words(text))


def dominant_script(text: str) -> str:
    """Name of the dominant script block of ``text`` — one of the script tags in
    ``_SCRIPT_RANGES``, or ``"latin"`` when ASCII letters win. Shared-script languages
    (Devanagari hi/mr/ne/kok/mai, Bengali bn/as, Arabic ur/sd/ks) all return the same
    tag, so comparing scripts of the question and the answer catches an ``"en"`` body
    for a Devanagari question without false-positiving between Marathi and Hindi.
    """
    script_counts: dict[str, int] = {}
    ascii_letters = 0
    for ch in text:
        code = ord(ch)
        if (0x41 <= code <= 0x5A) or (0x61 <= code <= 0x7A):
            ascii_letters += 1
            continue
        for lo, hi, script in _SCRIPT_RANGES:
            if lo <= code <= hi:
                script_counts[script] = script_counts.get(script, 0) + 1
                break
    if script_counts:
        best_script, best_count = max(script_counts.items(), key=lambda kv: kv[1])
        if best_count > ascii_letters:
            return best_script
    return "latin"
