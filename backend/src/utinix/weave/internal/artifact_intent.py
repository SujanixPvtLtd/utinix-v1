"""Detect whether the user asked Weave to save the reply as an artifact (ADR 0029).

The ADR is strict: ``a user asks for one in words; Weave never makes an artifact unasked``.
This module reads the query (not the model's reply, not the lane: no feedback loop) and
returns a ``Document`` or ``Code`` intent, or ``None`` when the user did not ask.

Pure: no I/O, no logging, no network. One regex pass per message.

The patterns are conservative: a phrase that only *sounds* like an artifact request
("code of conduct", "write-up", "let me document") never matches. Unit tests pin each.

Owner: Weave (Madhan).
"""

from __future__ import annotations

import re
from typing import Literal

ArtifactIntent = Literal["Document", "Code"]

# Document: explicit ask for a persisted write-up. The verb and the word "document" are both
# required so a phrase like "let me document the steps" (where the user is doing it, not
# asking Weave) does not match.
_DOCUMENT_RE = re.compile(
    r"\b("
    r"make(?:\s+this)?(?:\s+into)?\s+a?\s*document"
    r"|save(?:\s+this)?(?:\s+as)?\s+a?\s*document"
    r"|turn(?:\s+this)?(?:\s+into)?\s+a?\s*document"
    r"|write(?:\s+this)?(?:\s+up)?\s+as\s+a?\s*document"
    r"|draft(?:\s+this)?(?:\s+as)?\s+a?\s*document"
    r"|create\s+a?\s*document"
    r"|put(?:\s+this)?\s+in(?:\s+a)?\s+document"
    r")\b",
    re.IGNORECASE,
)

# Code: an explicit ask to write code in a named language, or "write the code" / "write some
# code". A bare "code" (as in "code of conduct") never matches.
_CODE_LANGUAGES = (
    "sql",
    "python",
    "typescript",
    "javascript",
    "rust",
    "bash",
    "shell",
    "json",
    "yaml",
    "html",
    "css",
    "ruby",
    "java",
    "kotlin",
    "php",
)
# "go" and "r" are left out on purpose: a hyphen counts as a word boundary, so `go` would
# match "write a go-ahead" and `r` would match "write the r-value". The negative tests in
# ``test_weave_artifact_intent.py`` pin this. Add them back only behind a regex that
# requires surrounding context (e.g. "golang", "r script") rather than the bare word.
_CODE_LANG_RE = "|".join(_CODE_LANGUAGES)
_CODE_RE = re.compile(
    r"\b("
    r"write\s+(?:the|a|some)\s+code\b"
    r"|write\s+(?:the|a|some)?\s*(?:" + _CODE_LANG_RE + r")\b"
    r"|give\s+me\s+(?:the|a|some)?\s*(?:" + _CODE_LANG_RE + r")\s+code\b"
    r"|code\s+for\s+(?:this|that)\b"
    r"|show\s+(?:the|a)\s+(?:" + _CODE_LANG_RE + r")\b"
    r")",
    re.IGNORECASE,
)


def artifact_intent(query: str) -> ArtifactIntent | None:
    """Return ``Document``, ``Code``, or ``None`` for the caller's request.

    Document wins over Code when both match: a user who says "write the Python and save as
    a document" is after the document. The chat answer path is unchanged either way; the
    intent only decides whether to save a copy as an artifact.
    """
    if not query or not query.strip():
        return None
    if _DOCUMENT_RE.search(query):
        return "Document"
    if _CODE_RE.search(query):
        return "Code"
    return None


__all__ = ["ArtifactIntent", "artifact_intent"]
