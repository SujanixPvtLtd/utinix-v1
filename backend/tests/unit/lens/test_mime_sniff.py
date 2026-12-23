"""The MIME signature sniffer for chat-attached uploads (ADR 0023).

The sniffer sees the bytes a client sent; the declared MIME is only trusted after ``verify``
agrees with what is actually there. Anything outside the four-format whitelist is refused.
"""

from __future__ import annotations

import io
import zipfile

from utinix.lens.internal.mime import (
    DOCX_MIME,
    JSON_MIME,
    PDF_MIME,
    TXT_MIME,
    sniff,
    verify,
)


def _minimal_docx() -> bytes:
    """A real Office XML container shape: zip with ``word/document.xml`` and Content Types."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zf:
        zf.writestr("[Content_Types].xml", "<?xml version='1.0'?><Types/>")
        zf.writestr("word/document.xml", "<?xml version='1.0'?><document/>")
    return buffer.getvalue()


def test_a_pdf_header_is_recognised_as_pdf() -> None:
    assert sniff(b"%PDF-1.7\n...") == PDF_MIME


def test_a_well_shaped_docx_zip_is_recognised_as_docx() -> None:
    assert sniff(_minimal_docx()) == DOCX_MIME


def test_a_zip_without_the_word_document_entry_is_not_a_docx() -> None:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zf:
        zf.writestr("hello.txt", "just a zip")
    assert sniff(buffer.getvalue()) is None


def test_a_valid_json_object_is_recognised_as_json_not_text() -> None:
    assert sniff(b'{"a": 1, "b": [2, 3]}') == JSON_MIME


def test_plain_utf8_text_is_recognised_as_text() -> None:
    assert sniff(b"Dear sir,\nPlease see attached.\n") == TXT_MIME


def test_a_pdf_header_followed_by_binary_still_wins_over_the_text_sniff() -> None:
    # The PDF magic is checked first so a text sniff never shadows a real PDF.
    assert sniff(b"%PDF-1.4\n\x00\x00binary") == PDF_MIME


def test_bytes_with_a_null_byte_are_not_text_or_json() -> None:
    # A control byte outside TAB/LF/CR invalidates the text sniff: binary files cannot pose
    # as plain text just because they happen to be UTF-8-safe.
    assert sniff(b"hello\x00world") is None


def test_undecodable_bytes_are_not_text() -> None:
    assert sniff(b"\xff\xfe\xfa") is None


def test_json_with_a_bom_is_still_recognised() -> None:
    assert sniff(b'\xef\xbb\xbf{"ok": true}') == JSON_MIME


def test_an_empty_payload_sniffs_as_nothing() -> None:
    # Empty is not a format: the API must refuse rather than guess.
    assert sniff(b"") is None


def test_verify_refuses_when_declared_does_not_match_the_bytes() -> None:
    # The classic malware-with-plausible-extension case.
    assert verify(b"MZ\x00\x01not-a-pdf", PDF_MIME) is False


def test_verify_refuses_an_unsupported_declared_type_even_if_the_bytes_match() -> None:
    assert verify(_minimal_docx(), "application/octet-stream") is False


def test_verify_accepts_each_whitelisted_kind() -> None:
    assert verify(b"%PDF-1.7\n", PDF_MIME) is True
    assert verify(_minimal_docx(), DOCX_MIME) is True
    assert verify(b"plain text\n", TXT_MIME) is True
    assert verify(b'{"ok": true}', JSON_MIME) is True


# #458: a multi-byte UTF-8 character straddling the 1 MiB peek window must not be read as
# "undecodable text". Odia and Devanagari characters are three bytes each, so the product's
# main languages hit this often — every one of the three byte offsets within a three-byte
# character is a potential failure, so we check all three.
def test_text_over_the_peek_window_is_recognised_when_a_character_straddles_the_cut() -> None:
    odia = "\u0b15"  # ODIA LETTER KA; UTF-8: e0 ad 95 (3 bytes)
    assert len(odia.encode("utf-8")) == 3
    for pre in (1024 * 1024 - 2, 1024 * 1024 - 1, 1024 * 1024):
        payload = (b"a" * pre) + odia.encode("utf-8") + (b"b" * 16)
        assert sniff(payload) == TXT_MIME, f"failed at pre-cut offset {pre}"


# #458: 0x7F-0x9F (DEL and C1 controls) are not TAB/LF/CR and must not be reported as text,
# even though they decode as valid UTF-8.
def test_a_c1_control_byte_makes_the_sniff_refuse_text() -> None:
    for c1 in (0x7F, 0x80, 0x85, 0x9F):
        assert sniff(bytes([ord("a"), c1, ord("b")])) is None, f"C1 {c1:#x} leaked through"
