"""Names are not masked; emails and addresses are masked in user text after a cue (CH-33, I-1)."""

from __future__ import annotations

import pytest

from utinix.shield.api import Shield, ShieldPorts, mask, mask_with_report
from utinix.shield.fakes import FakeClock, FakeDecisionSink
from utinix.shield.ports import CheckContext, IdentifierKind, OutputRequest

K = IdentifierKind


@pytest.mark.parametrize(
    ("text", "expected", "counts"),
    [
        ("mail me at ravi.k@example.com", "mail me at [EMAIL]", {K.EMAIL: 1}),
        ("ravi9876543210@gmail.com", "[EMAIL]", {K.EMAIL: 1}),
        (
            "My name is Ravi Kumar and my bill is high",
            "My name is Ravi Kumar and my bill is high",
            {},
        ),
        ("mera naam ravi kumar hai", "mera naam ravi kumar hai", {}),
        ("myself Sunita Devi, consumer", "myself Sunita Devi, consumer", {}),
        ("Name: Sunita Devi", "Name: Sunita Devi", {}),
        ("Shri A. K. Das, AE", "Shri A. K. Das, AE", {}),
        ("S/o Late Haren Das", "S/o Late Haren Das", {}),
        ("मेरा नाम रवि कुमार है", "मेरा नाम रवि कुमार है", {}),
        ("আমার নাম রবি দাস।", "আমার নাম রবি দাস।", {}),
        (
            "my address is 12/3 Lake Road, Kolkata 700029",
            "my address is [ADDRESS]",
            {K.ADDRESS: 1},
        ),
        (
            "Vill: Rampur, P.O.: Kalna, Dist: Purba Bardhaman",
            "Vill: [ADDRESS], P.O.: [ADDRESS], Dist: [ADDRESS]",
            {K.ADDRESS: 3},
        ),
        ("Flat 4B, 27 Rash Behari Avenue", "Flat 4B, [ADDRESS]", {K.ADDRESS: 1}),
        ("shifted to Howrah - 711101", "shifted to [ADDRESS]", {K.ADDRESS: 1}),
        ("ঠিকানা: ১২ লেক রোড, কলকাতা", "ঠিকানা: [ADDRESS]", {K.ADDRESS: 1}),
        (
            "எனது முகவரி 12/3 Lake Road, Chennai",
            "எனது முகவரி [ADDRESS]",
            {K.ADDRESS: 1},
        ),
        (
            "నా చిరునామా 12/3 Lake Road, Hyderabad",
            "నా చిరునామా [ADDRESS]",
            {K.ADDRESS: 1},
        ),
        (
            "ನನ್ನ ವಿಳಾಸ 12/3 Lake Road, Bengaluru",
            "ನನ್ನ ವಿಳಾಸ [ADDRESS]",
            {K.ADDRESS: 1},
        ),
        (
            "എന്റെ വിലാസം 12/3 Lake Road, Kochi",
            "എന്റെ വിലാസം [ADDRESS]",
            {K.ADDRESS: 1},
        ),
        (
            "send it to எனது முகவரி 12/3 Lake Road, Chennai",
            "send it to எனது முகவரி [ADDRESS]",
            {K.ADDRESS: 1},
        ),
        (
            "send it to எனது முகவரி 12/3 Lake Road, Chennai phone 9876543210",
            "send it to எனது முகவரி [ADDRESS] phone XXXXXX3210",
            {K.ADDRESS: 1, K.PHONE: 1},
        ),
        (
            "send to আমার ঠিকানা 12/3 Lake Road, Kolkata consumer 1234567890",
            "send to আমার ঠিকানা [ADDRESS] consumer XXXXXX7890",
            {K.ADDRESS: 1, K.CONSUMER_NUMBER: 1},
        ),
        (
            "send to ನನ್ನ ವಿಳಾಸ 12/3 Lake Road, Bengaluru bank account 123456789",
            "send to ನನ್ನ ವಿಳಾಸ [ADDRESS] bank account XXXXX6789",
            {K.ADDRESS: 1, K.BANK_ACCOUNT: 1},
        ),
        ("ஊர்: Rampur", "ஊர்: [ADDRESS]", {K.ADDRESS: 1}),
    ],
)
def test_personal_data_is_masked(text: str, expected: str, counts: dict[K, int]) -> None:
    report = mask_with_report(text)
    assert report.text.value == expected
    assert dict(report.counts) == counts


@pytest.mark.parametrize(
    "cue",
    [
        "my address is",
        "मेरा पता",
        "আমার ঠিকানা",
        "எனது முகவரி",
        "నా చిరునామా",
        "ನನ್ನ ವಿಳಾಸ",
        "എന്റെ വിലാസം",
        "ਮੇਰਾ ਪਤਾ",
        "મારું સરનામું",
        "ମୋ ଠିକଣା",
        "মোৰ ঠিকনা",
        "माझा पत्ता",
        "मेरो ठेगाना",
        "मम आवासः",
        "منهنجو پتو",
        "میرا پتہ",
        "मांय पत्तो",
        "हमार पता",
        "অইথিবা ঠিকানা",
        "ᱤᱧᱟᱜ ᱴᱷᱤᱠᱟᱱᱟ",
    ],
)
def test_address_cues_with_english_numbers(cue: str) -> None:
    report = mask_with_report(f"send to {cue} 12 Lake Road, Testcity phone 9876543210")
    assert report.text.value == f"send to {cue} [ADDRESS] phone XXXXXX3210"
    assert dict(report.counts) == {K.ADDRESS: 1, K.PHONE: 1}


@pytest.mark.parametrize(
    "cue",
    [
        "mera pata",
        "amar thikana",
        "en mukavari",
        "nanna vilasa",
        "ente vilasam",
        "maru sarname",
        "mero thegana",
    ],
)
def test_romanized_address_cues_with_english_numbers(cue: str) -> None:
    report = mask_with_report(f"send to {cue} 12 Lake Road, Testcity phone 9876543210")
    assert report.text.value == f"send to {cue} [ADDRESS] phone XXXXXX3210"
    assert dict(report.counts) == {K.ADDRESS: 1, K.PHONE: 1}


@pytest.mark.parametrize(
    "text",
    [
        "my name is wrong on the bill",
        "mera naam badalna hai",
        "Late Payment Surcharge applies",
        "please address the meter issue",
        "mujhe pata nahi kab bill aayega",
        "Total - 125000 for the quarter",
        "the email address: is not on my bill",
    ],
)
def test_ordinary_text_is_not_masked(text: str) -> None:
    assert mask(text).value == text


async def test_answers_keep_internal_emails_from_documents() -> None:
    ports = ShieldPorts(FakeDecisionSink(), FakeClock(), internal_domains=frozenset({"example.in"}))
    shield = Shield(ports)
    answer = "Contact Shri A. K. Das at helpdesk@example.in or 9876543210."
    request = OutputRequest(CheckContext("r", "billing"), mask("whom to contact?"), answer)
    verdict = await shield.check_output(request)
    assert verdict.text == "Contact Shri A. K. Das at helpdesk@example.in or XXXXXX3210."
