"""Language detection used to pin an answer's language to the question's (#76, #610)."""

from __future__ import annotations

import pytest

from utinix.weave import LANGUAGE_CODES, LANGUAGE_NAMES, detect_language
from utinix.weave.internal.language import dominant_script

# #610 AC 1: the 23 codes covered are English plus the 22 scheduled languages of India.
_EVERY_SUPPORTED_CODE = frozenset(
    {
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
    }
)


def test_an_english_sentence_is_english() -> None:
    assert detect_language("How often is an aluminium ladder inspected?") == "en"


def test_a_hindi_question_in_devanagari_is_hindi() -> None:
    """#76: this exact kind of question used to come back in Hindi from an English prompt.

    The answer side must pin itself to the question's script so the two match.
    """
    assert detect_language("एल्युमीनियम सीढ़ी का निरीक्षण कितनी बार होता है?") == "hi"


def test_a_tamil_question_is_tamil() -> None:
    assert detect_language("மின்சாரக் கட்டணம் என்ன?") == "ta"


def test_a_short_stray_word_does_not_flip_english() -> None:
    """A single inline Hindi word in an English sentence keeps the sentence English.

    Staff often paste a two-word heading (``बिजली शुल्क``) into an otherwise English
    question; the detector should not flip the whole sentence's language on that.
    """
    assert detect_language("What is the बिल charge?") == "en"


def test_many_hindi_characters_outweigh_a_few_english() -> None:
    """A question that is mostly Hindi with an English acronym is Hindi."""
    assert detect_language("DTR का भार वितरण कैसे होता है?") == "hi"


def test_empty_and_whitespace_are_english() -> None:
    assert detect_language("") == "en"
    assert detect_language("   \n\t  ") == "en"


def test_every_language_has_a_name() -> None:
    """Every code the detector can return names a language in English (for the prompt)."""
    names: dict[str, str] = {str(k): v for k, v in LANGUAGE_NAMES.items()}
    for code in _EVERY_SUPPORTED_CODE:
        assert code in names
        assert names[code]


def test_language_codes_covers_the_22_scheduled_plus_english() -> None:
    """#610 AC 1 + AC 5: ``Lang`` has all 23 codes (ISO 639-1 where one exists)."""
    assert frozenset(LANGUAGE_CODES) == _EVERY_SUPPORTED_CODE
    assert frozenset(LANGUAGE_NAMES) == _EVERY_SUPPORTED_CODE
    # No duplicates in the ordered tuple.
    assert len(LANGUAGE_CODES) == len(_EVERY_SUPPORTED_CODE)


@pytest.mark.parametrize(
    ("sample", "expected"),
    [
        # #610 AC 2: Devanagari is shared by Hindi, Marathi, Nepali, Konkani, Maithili,
        # Sanskrit, Dogri, Bodo. Two cue-word hits pick the specific language; otherwise
        # the script's main language (Hindi) wins.
        ("तुम्ही कसे आहात? आम्ही आहोत आणि माझे नाव राम आहे.", "mr"),
        ("तपाईं कति हुन्छ? मेरो नाम छ र गर्नुहोस्।", "ne"),
        ("अहम् अस्ति। कथम् भवति? मम नाम रामः। किम् सन्ति।", "sa"),
        ("अहाँ कोना छी? हमर नाम छथि अछि।", "mai"),
        ("तुमकां किदें जाता? म्हाका आसा कित्याक।", "kok"),
        # A plain Devanagari sentence with no cue words defaults to Hindi.
        ("यह एक सामान्य वाक्य है।", "hi"),
        # Bengali/Assamese sharing: ৰ and ৱ are Assamese-only letters.
        ("ৰাম কেনে আছে? ৱইনামে।", "as"),
        # Arabic script: Urdu is the default; Sindhi and Kashmiri are flagged by letters.
        ("یہ کیا ہے؟ آپ کیسے ہیں۔", "ur"),  # noqa: RUF001 - Urdu text uses Arabic punctuation
        ("ٲسؠ کیا چھ۔", "ks"),  # noqa: RUF001 - Kashmiri text uses Arabic punctuation
        # Meitei Mayek and Ol Chiki are script-unique: mni and sat.
        ("ꯃꯤꯇꯩ ꯃꯌꯦꯛ", "mni"),
        ("ᱚᱞᱪᱤᱠᱤ ᱯᱚᱱᱚᱛ", "sat"),
    ],
)
def test_shared_script_resolves_to_the_specific_language(sample: str, expected: str) -> None:
    assert detect_language(sample) == expected


@pytest.mark.parametrize(
    ("sample", "expected"),
    [
        # #610 AC 2 + the issue body's example: romanised ("amar bill keno beshi") is Bengali.
        ("amar bill keno beshi? apnar bolun kemon hobe", "bn"),
        ("meri bill kyun itni zyada hai? kaise kam kare mujhe batao", "hi"),
        ("ennoda bill eppadi irukku? ungal illai venum sollunga", "ta"),
        ("naaku bill enti? meeru cheppandi kavali undi", "te"),
        ("mazha bill majhi aahe. tumhi aahet aani majha", "mr"),
    ],
)
def test_romanised_indic_is_not_english(sample: str, expected: str) -> None:
    assert detect_language(sample) == expected


def test_english_cue_words_outweigh_a_single_romanised_hit() -> None:
    """One Hindi loan-word ("hai") in an English sentence stays English."""
    assert detect_language("The invoice hai in the folder for your review.") == "en"


@pytest.mark.parametrize(
    ("sample", "expected"),
    [
        ("কোন নিয়ম আছে?", "bn"),
        ("ਬਿਜਲੀ ਦਾ ਖਰਚਾ ਕੀ ਹੈ?", "pa"),
        ("વિદ્યુત બિલ શું છે?", "gu"),
        ("ବିଜୁଳି ଦର କ'ଣ?", "or"),
        ("ವಿದ್ಯುತ್ ಶುಲ್ಕ ಏನು?", "kn"),
        ("വൈദ്യുതി നിരക്ക് എന്താണ്?", "ml"),
        ("విద్యుత్ ఛార్జీ ఎంత?", "te"),
    ],
)
def test_other_indic_scripts_route_to_their_language(sample: str, expected: str) -> None:
    assert detect_language(sample) == expected


# ---- dominant_script: the default flag-off body-language gate (#649 Lourdu re-review) ----


def test_dominant_script_of_english_is_latin() -> None:
    assert dominant_script("Casual leave is 12 days a year.") == "latin"


@pytest.mark.parametrize(
    ("sample"),
    [
        "क्या छुट्टी का नियम है?",  # Hindi
        "पगाराची रक्कम काय?",  # Marathi — same Devanagari as Hindi
        "विजेचा दर किती?",  # Marathi — same Devanagari as Hindi
    ],
)
def test_devanagari_variants_all_report_the_same_script(sample: str) -> None:
    """Hindi, Marathi, Nepali, Konkani and Maithili share the Devanagari block.
    The flag-off gate compares scripts, so a Marathi answer to a Hindi question
    is NOT a mismatch."""
    assert dominant_script(sample) == "Deva"
