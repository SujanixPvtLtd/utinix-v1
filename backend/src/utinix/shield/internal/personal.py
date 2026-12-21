"""Email addresses and postal addresses in user text (CH-33, I-1).

Rules with cues, no model: an email has a fixed shape; an address is masked after cue phrases in
English, Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam and other Indian languages, a form
label such as "Vill:" or "P.O.:", a street ("12 Lake Road"), or "Kolkata - 700001". Names are not
masked. Masks keep nothing of the value.

Owner: Shield + Proof (Kartick).
"""

from __future__ import annotations

import re
from collections.abc import Callable, Mapping

from utinix.shield.ports import IdentifierKind

Hit = Callable[[IdentifierKind, str, str], str]  # kind, mask, original

EMAIL = re.compile(
    r"(?<![\w.+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(?![\w-])"
)

# Words that end a name or show that the "name" is something else ("my name is wrong").
_STOP = (
    "is|am|are|was|and|or|but|from|here|my|me|i|the|a|an|of|on|in|to|for|with|please|pls|sir|"
    "madam|ji|hai|hain|hoon|hun|hu|h|aur|ka|ki|ke|se|mein|bol|raha|rahi|speaking|calling|not|"
    "wrong|incorrect|misspelled|spelled|spelling|changed|change|update|updated|correction|"
    "galat|nahi|nahin|badalna|badalwana|badla|missing|on|in|bill|meter|connection"
)
_WORD = rf"(?!(?:{_STOP})\b)[^\s,.;:!?।()\[\]\"'0-9]+"
_NAME_ANY_CASE = re.compile(
    r"(?i:\b(?:my name is|my name:|name\s*[:\-]|mera naam|myself)\s+)"
    rf"(?P<name>(?i:{_WORD})(?:[ ]+(?i:{_WORD})){{0,2}})"
)
_CAP = r"(?:[A-Z][a-z'\-]+|[A-Z]\.?)"
_NAME_TITLED = re.compile(
    r"(?i:\b(?:mr|mrs|ms|dr|smt|shri|sri|kumari|[sdwc]/o)\.?\s+)"
    rf"(?P<name>{_CAP}(?:\s*{_CAP}){{0,3}})(?![a-z])"
)
_NAME_INDIC = re.compile(
    r"(?:मेरा नाम|नाम\s*[:\-]|আমার নাম|নাম\s*[:\-])\s*"
    r"(?P<name>(?:(?!है|हूँ|हूं|এবং|আর)[^\s,।!?0-9]+)(?:\s+(?!है|हूँ|हूं|এবং|আর)[^\s,।!?0-9]+){0,2})"
)
_ADDRESS_CUES: Mapping[str, tuple[str, ...]] = {
    "en": ("my address(?: is)?", r"(?<!mail )address\s*(?:is|[:\-])"),
    "hi": ("मेरा पता", r"पता\s*[:\-]", "mera pata", "mera address"),
    "bn": ("আমার ঠিকানা", r"ঠিকানা\s*[:\-]?", "amar thikana", r"thikana\s*[:\-]"),
    "ta": (
        "எனது முகவரி",
        r"முகவரி\s*[:\-]?",
        "en mukavari",
        "en mugavari",
        r"mukavari\s*[:\-]?",
    ),
    "te": ("నా చిరునామా", r"చిరునామా\s*[:\-]?", "na chirunama", r"chirunama\s*[:\-]?"),
    "kn": ("ನನ್ನ ವಿಳಾಸ", r"ವಿಳಾಸ\s*[:\-]?", "nanna vilasa", r"vilasa\s*[:\-]?"),
    "ml": ("എന്റെ വിലാസം", r"വിലാസം\s*[:\-]?", "ente vilasam", r"vilasam\s*[:\-]?"),
    "pa": ("ਮੇਰਾ ਪਤਾ", r"ਪਤਾ\s*[:\-]?", "mera pata", r"pata\s*[:\-]"),
    "gu": ("મારું સરનામું", r"સરનામું\s*[:\-]?", "maru sarname", r"sarname\s*[:\-]?"),
    "or": ("ମୋ ଠିକଣା", r"ଠିକଣା\s*[:\-]?", "mo thikana", r"thikana\s*[:\-]"),
    "as": ("মোৰ ঠিকনা", r"ঠিকনা\s*[:\-]?", "mor thikana", r"thikana\s*[:\-]"),
    "mr": ("माझा पत्ता", r"पत्ता\s*[:\-]?", "maja patta", r"patta\s*[:\-]?"),
    "ne": ("मेरो ठेगाना", r"ठेगाना\s*[:\-]?", "mero thegana", r"thegana\s*[:\-]?"),
    "sa": ("मम आवासः", r"आवास\s*[:\-]?", "mama avasah", r"avasa\s*[:\-]?"),
    "sd": ("منهنجو پتو", r"پتو\s*[:\-]?", "manhjo pata", r"pata\s*[:\-]"),
    "ur": ("میرا پتہ", r"پتہ\s*[:\-]?", "mera pata", r"pata\s*[:\-]"),
    "brx": ("मेरा पता", r"पता\s*[:\-]", "mera pata"),
    "doi": ("मेरा पता", r"पता\s*[:\-]", "mera pata"),
    "ks": ("میر پتہ", r"پتہ\s*[:\-]?", "mera pata"),
    "kok": ("मांय पत्तो", r"पत्तो\s*[:\-]?", "maiy patto", r"patto\s*[:\-]?"),
    "mai": ("हमार पता", r"पता\s*[:\-]", "hamar pata"),
    "mni": ("অইথিবা ঠিকানা", r"ঠিকানা\s*[:\-]?", "eithiba thikana", r"thikana\s*[:\-]"),
    "sat": ("ᱤᱧᱟᱜ ᱴᱷᱤᱠᱟᱱᱟ", r"ᱴᱷᱤᱠᱟᱱᱟ\s*[:\-]?", "ijag thikana", r"thikana\s*[:\-]"),
}
_ADDRESS_CUE = re.compile(
    r"(?i:\b(?:" + "|".join(cue for cues in _ADDRESS_CUES.values() for cue in cues) + r")\s*)"
    r"(?!\[)(?P<address>[^\n।]{4,150}?)"
    r"(?=\n|।|$|\.\s+[A-Z]|\s+(?i:and my|aur mera|phone|mobile|bank|account|a/c|acct|"
    r"consumer|customer)\b)"
)
_ADDRESS_FIELD = re.compile(
    r"(?i:\b(?:vill(?:age)?|p\.?\s?o|p\.?\s?s|dist(?:rict)?|pin\s?(?:code)?|"
    r"गाँव|ग्राम|ডাকঘর|জেলা|ஊர்|கிராமம்|மாவட்டம்|గ్రామం|జిల్లా|ಗ್ರಾಮ|ಜಿಲ್ಲೆ|"
    r"ഗ്രാമം|ജില്ല|ਪਿੰਡ|ਜ਼ਿਲ੍ਹਾ|ગામ|જિલ્લો|ଗ୍ରାମ|ଜିଲ୍ଲା|गाव|जिल्हा|"
    r"गाउँ|जिल्ला|گاؤں|ضلع)\.?\s*[:\-]\s*)"
    r"(?!\[)(?P<address>[^,\n;।]{1,60})"
)
_STREET = re.compile(
    r"\b\d{1,5}[A-Za-z]?(?:/\d{1,5}[A-Za-z]?)*,?\s+(?:[A-Z][a-z]+\s+){1,3}"
    r"(?:Road|Rd|Lane|Ln|Street|St|Sarani|Para|Pally|Palli|Nagar|Colony|Bazar|Bazaar|Avenue|Ave"
    r"|Marg|Path)\b\.?"
)
_CITY_PIN = re.compile(
    r"\b(?!(?:Total|Amount|Bill|Due|Paid|Balance|Units|Rs|Arrear|Arrears)\b)[A-Z][a-z]+"
    r"\s*-\s*[1-9][0-9]{5}\b"
)


def mask_email(text: str, hit: Hit) -> str:
    return EMAIL.sub(lambda m: hit(IdentifierKind.EMAIL, "[EMAIL]", m[0]), text)


def mask_names_and_addresses(text: str, hit: Hit) -> str:
    def group(name: str, kind: IdentifierKind, mask: str) -> Callable[[re.Match[str]], str]:
        def sub(m: re.Match[str]) -> str:
            start, end = m.span(name)
            value = hit(kind, mask, m[name])
            return m[0][: start - m.start()] + value + m[0][end - m.start() :]

        return sub

    address = group("address", IdentifierKind.ADDRESS, "[ADDRESS]")
    text = _ADDRESS_CUE.sub(address, text)
    text = _ADDRESS_FIELD.sub(address, text)
    text = _STREET.sub(lambda m: hit(IdentifierKind.ADDRESS, "[ADDRESS]", m[0]), text)
    return _CITY_PIN.sub(lambda m: hit(IdentifierKind.ADDRESS, "[ADDRESS]", m[0]), text)
