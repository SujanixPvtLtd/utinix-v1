"""Query intent for ADR 0029 step 4: Document, Code or None.

ADR: "a user asks for one in words; Weave never makes an artifact unasked." The detector
reads only the query; the lane and the model's reply play no part, so there is no feedback
loop.
"""

from __future__ import annotations

import pytest

from utinix.weave.internal.artifact_intent import artifact_intent


@pytest.mark.parametrize(
    "query",
    [
        "Make this a document",
        "make this into a document",
        "make a document of the steps",
        "save this as a document",
        "turn this into a document",
        "write this up as a document",
        "draft this as a document",
        "create a document from the policy",
        "put this in a document",
    ],
)
def test_document_intent(query: str) -> None:
    assert artifact_intent(query) == "Document"


@pytest.mark.parametrize(
    "query",
    [
        "write the SQL to count overdue invoices",
        "write some python for this",
        "give me the python code",
        "give me some bash code to rotate logs",
        "code for this",
        "show the typescript",
    ],
)
def test_code_intent(query: str) -> None:
    assert artifact_intent(query) == "Code"


@pytest.mark.parametrize(
    "query",
    [
        "What is the leave policy for maternity?",
        "Explain the code of conduct",  # "code" as a noun, not a request
        "I will document this later",  # user does it, not Weave
        "Write-up a summary",  # no "document" or "code" keyword
        "Draft the reply",  # ambiguous; artifacts need "as a document"
        "python is a snake",  # mentions python but not "write"
        # Hyphenated words that read like a language. ``go`` and ``r`` are deliberately
        # out of ``_CODE_LANGUAGES`` so these never match (Lourdu, #549 review).
        "write a go-ahead for the deployment",
        "write the r-value and the l-value",
    ],
)
def test_no_intent(query: str) -> None:
    assert artifact_intent(query) is None


def test_empty_query_is_none() -> None:
    assert artifact_intent("") is None
    assert artifact_intent("   ") is None


def test_document_wins_over_code_when_both_match() -> None:
    assert artifact_intent("Write the python and save as a document") == "Document"
