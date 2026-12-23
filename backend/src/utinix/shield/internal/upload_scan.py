"""Scan a chat-attached upload before Lens ingests it (ADR 0023).

The port layer caps bytes and the Lens MIME sniffer confirms the declared type; this module
is the last gate before extraction. It runs:

* universal EICAR match (the AV test signature; a real scanner would catch it too),
* an optional plug-in ``MalwareScanner`` for signature engines (clamd, YARA, cloud API),
* format-aware policy rules that refuse carriers we will not ingest regardless of the
  scanner's verdict: encrypted PDFs, PDFs with ``/JavaScript`` or ``/EmbeddedFile`` objects,
  DOCX with ``word/vbaProject.bin`` (macros), DOCX that are not valid ZIPs.

Reasons are stable codes (``UploadBlockReason``); the API maps them to HTTP status (I-1,
no user content in logs or errors).

Owner: Shield + Proof (Kartick).
"""

from __future__ import annotations

import zipfile
from io import BytesIO

from utinix.shield.ports import (
    MalwareScanner,
    Outcome,
    UploadVerdict,
)
from utinix.vault.ports import ATTACHMENT_MIME, MAX_ATTACHMENT_BYTES

# The EICAR anti-malware test file. Scanning for its byte string is a standard way to
# confirm an AV scanner's path is wired. The constant is assembled with ``+`` so the full
# signature never sits as one literal in source, which keeps file-level AV tools quiet.
_EICAR = b"X5O!P%@AP[4\\PZX54(P^)7CC)7}$" + b"EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"

_PDF_MIME = ATTACHMENT_MIME["pdf"]
_DOCX_MIME = ATTACHMENT_MIME["docx"]
_TXT_MIME = ATTACHMENT_MIME["txt"]
_JSON_MIME = ATTACHMENT_MIME["json"]
_WHITELIST: frozenset[str] = frozenset(ATTACHMENT_MIME.values())


async def scan_upload(
    payload: bytes,
    mime: str,
    *,
    scanner: MalwareScanner | None = None,
) -> UploadVerdict:
    """Return PASS when the upload may proceed to Lens, or BLOCK with a stable reason.

    ``mime`` must already be the MIME sniffer's verified type; a value outside the
    attachment whitelist is refused as ``unsupported_mime``.
    """
    universal = _universal_checks(payload, mime)
    if universal is not None:
        return universal

    format_verdict = _format_checks(payload, mime)
    if format_verdict is not None:
        return format_verdict

    if scanner is not None:
        plugged = await scanner.scan(payload, mime)
        if plugged.blocked():
            return plugged

    return UploadVerdict(Outcome.PASS)


def _universal_checks(payload: bytes, mime: str) -> UploadVerdict | None:
    if len(payload) > MAX_ATTACHMENT_BYTES:
        return UploadVerdict(Outcome.BLOCK, reason="upload_too_large", rail="size_cap")
    if mime not in _WHITELIST:
        return UploadVerdict(Outcome.BLOCK, reason="unsupported_mime", rail="mime_whitelist")
    if _EICAR in payload:
        return UploadVerdict(Outcome.BLOCK, reason="malware_eicar", rail="eicar")
    return None


def _format_checks(payload: bytes, mime: str) -> UploadVerdict | None:
    if mime == _PDF_MIME:
        return _scan_pdf(payload)
    if mime == _DOCX_MIME:
        return _scan_docx(payload)
    return None


def _scan_pdf(payload: bytes) -> UploadVerdict | None:
    """Refuse PDFs we will not ingest: encrypted, or carrying JavaScript, auto-actions or
    embedded files.

    The scan reads PDF names as PDF 32000 §7.3.5 defines them: a ``/`` begins a name, which
    runs until a delimiter and may use ``#xx`` hex escapes for any byte. So ``/J#61vaScript``
    is the same name as ``/JavaScript`` (``#61`` = ``a``) and matches. Known limitation
    (#459 follow-up): names inside compressed object streams (``/ObjStm``, Flate-encoded,
    standard since PDF 1.5) are not inspected here — that path is left to the plug-in
    ``MalwareScanner`` or a future lens-side PDF walker that can decode streams.
    """
    for name in _pdf_names(payload):
        if name == b"/Encrypt":
            return UploadVerdict(Outcome.BLOCK, reason="pdf_encrypted", rail="pdf_policy")
        if name in _PDF_JS_NAMES:
            return UploadVerdict(Outcome.BLOCK, reason="pdf_javascript", rail="pdf_policy")
        if name in _PDF_EMBED_NAMES:
            return UploadVerdict(Outcome.BLOCK, reason="pdf_embedded_file", rail="pdf_policy")
    return None


_PDF_NAME_DELIMITERS = frozenset(b" \t\r\n/<([>")
# ``/JavaScript`` and ``/JS`` are the direct action names; ``/OpenAction`` and ``/AA``
# (Additional Actions) are PDF entries that reference a JS action object — refusing them is
# cheaper than tracing the indirect reference and loses no legitimate ingest use case.
_PDF_JS_NAMES: frozenset[bytes] = frozenset({b"/JavaScript", b"/JS", b"/OpenAction", b"/AA"})
# ``/EmbeddedFile`` is the subtype, ``/EmbeddedFiles`` the Names-tree entry; a file carrying
# either is refused.
_PDF_EMBED_NAMES: frozenset[bytes] = frozenset({b"/EmbeddedFile", b"/EmbeddedFiles"})


def _pdf_names(payload: bytes) -> list[bytes]:
    """Every ``/name`` in the PDF, with ``#xx`` escapes decoded to their actual bytes.

    The payload is bytes, so we iterate on bytes: ``payload[i]`` is an ``int`` (0-255) and
    ``bytes((b,))`` makes it a single-byte bytes value.
    """
    names: list[bytes] = []
    i = 0
    length = len(payload)
    while i < length:
        if payload[i] != _SLASH:
            i += 1
            continue
        start = i
        i += 1
        decoded = bytearray(b"/")
        while i < length and payload[i] not in _PDF_NAME_DELIMITERS:
            if payload[i] == _HASH and i + 2 < length:
                hi = _HEX_DIGITS.get(payload[i + 1])
                lo = _HEX_DIGITS.get(payload[i + 2])
                if hi is not None and lo is not None:
                    decoded.append((hi << 4) | lo)
                    i += 3
                    continue
            decoded.append(payload[i])
            i += 1
        if len(decoded) > 1:
            names.append(bytes(decoded))
        if i == start:  # defensive; should not happen since we advance on '/'
            i += 1
    return names


_SLASH = ord("/")
_HASH = ord("#")
_HEX_DIGITS: dict[int, int] = {
    **{ord(c): int(c, 16) for c in "0123456789"},
    **{ord(c): int(c, 16) for c in "abcdef"},
    **{ord(c): int(c, 16) for c in "ABCDEF"},
}


def _scan_docx(payload: bytes) -> UploadVerdict | None:
    """DOCX is a ZIP; refuse one that will not open, or that carries a macro project.

    OOXML (ECMA-376) locates parts through ``[Content_Types].xml`` and relationships, not
    through hard-coded part names: a macro project stored at ``word/renamed.bin`` is still a
    macro as long as ``application/vnd.ms-office.vbaProject`` is declared for it. So we
    check the content-types manifest and the legacy part name, and refuse if either fires.
    """
    try:
        with zipfile.ZipFile(BytesIO(payload)) as archive:
            names = set(archive.namelist())
            content_types = (
                archive.read("[Content_Types].xml") if "[Content_Types].xml" in names else b""
            )
    except (zipfile.BadZipFile, KeyError):
        return UploadVerdict(Outcome.BLOCK, reason="docx_bad_zip", rail="docx_policy")
    if "word/vbaProject.bin" in names or b"vnd.ms-office.vbaProject" in content_types:
        return UploadVerdict(Outcome.BLOCK, reason="macro_enabled", rail="docx_policy")
    return None


__all__ = ["scan_upload"]
