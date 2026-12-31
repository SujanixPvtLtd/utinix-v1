"""The FSM's Shield-prefer language rule (ADR 0034 AC 4, #610 / Lourdu's #655 blockers).

Shield's language identifier (IndicLID, #617) exposes the user's language on the gate's
verdict; Weave also runs its own detector. The FSM takes Shield's code only when it is at
least as specific as Weave's — same script family and Weave came back with that family's
generic head (``hi``/``bn``/``ur``). A cross-family disagreement (Shield ``hi`` vs Weave
``en`` for a Hinglish Latin query) keeps Weave; a sibling Weave has already named
(``mr``/``as``/``sd``/``ks``) keeps Weave; a romanised Indic that Weave recognised keeps
Weave even when Shield's Latin fallback says ``en``.

Every test asserts the resolved code reaches the generator (``languages_seen``) **and**
that the answer completed on the first attempt (``len(languages_seen) == 1``). Lourdu's
#655 point 3: an "answered" outcome is not enough — a Shield-flattened code can still
round-trip through a wasted ``language_body_mismatch`` regenerate before refusing, so the
test pins the regenerate count too.
"""

from __future__ import annotations

import pytest

from tests.unit._asserts import (
    assert_answered,
    good_chunk,
    good_output,
    make_ports,
    make_request,
    policy_classifier,
    tokens_for,
)
from utinix.weave.api import Answered, EvidenceChunk, ModelOutput, Quote
from utinix.weave.fakes import FakeGenerator, FakeRetriever, FakeSafetyGate
from utinix.weave.internal.fsm import run_chat_answer
from utinix.weave.internal.language import Lang

pytestmark = pytest.mark.asyncio


def _deva_chunk() -> EvidenceChunk:
    """A chunk whose text is in Devanagari so a Devanagari answer's body-script matches."""
    return EvidenceChunk(
        chunk_id="c1",
        text="पात्र कर्मचारियों को 180 दिन का मातृत्व अवकाश मिलता है।",
        document_version_id="doc-v1",
        clause_id="clause-1",
        title="मातृत्व अवकाश नीति",
        doc_id="doc-maternity",
        page=1,
        score=0.9,
    )


def _deva_output() -> ModelOutput:
    """An ``Answered`` whose body is in Devanagari (matches a Devanagari question's script)."""
    return ModelOutput(
        verdict=Answered(
            kind="answered",
            quotes=[Quote(chunk_id="c1", text="180 दिन")],
            answer="पात्र कर्मचारियों को 180 दिन का मातृत्व अवकाश मिलता है।",
            refs=[1],
        )
    )


async def _run(
    *,
    query: str,
    shield_language: Lang | None,
    deva_answer: bool = False,
) -> FakeGenerator:
    generator = FakeGenerator(
        token_batches=[tokens_for('{"verdict": ...}')],
        outputs=[_deva_output() if deva_answer else good_output()],
    )
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[_deva_chunk() if deva_answer else good_chunk()]),
        generator=generator,
        safety=FakeSafetyGate(prompt_language=shield_language),
    )
    events = [e async for e in run_chat_answer(request=make_request(query=query), ports=ports)]
    assert_answered(events)
    return generator


async def test_fsm_prefers_shield_when_weave_returned_the_family_head() -> None:
    """Shield ``mr`` + Weave ``hi`` (Devanagari head): Shield is more specific — thread ``mr``."""
    # "मेरा बिल क्या है" — Devanagari Hindi; Weave's detector returns the family head ``hi``.
    generator = await _run(query="मेरा बिल क्या है", shield_language="mr", deva_answer=True)
    assert generator.languages_seen == ["mr"]


async def test_fsm_keeps_weave_detection_when_shield_returns_a_generic_head() -> None:
    """Shield ``hi`` + Weave ``mr`` (a Devanagari sibling): Weave is more specific — keep ``mr``.

    Lourdu's #655 blocker 2: on main Shield returns the script's head for every question
    in that script. Taking it would flatten ``mr`` back to ``hi`` and the body-script
    regenerate would be wasted; the answer must land on the first attempt in ``mr``.
    """
    # "किती पैसे आहेत" — Marathi (Devanagari), Weave's detector recognises the ``कि``/``ते`` cues.
    generator = await _run(query="किती पैसे आहेत", shield_language="hi", deva_answer=True)
    assert generator.languages_seen == ["mr"]


async def test_fsm_keeps_weave_detection_when_shield_disagrees_across_families() -> None:
    """Shield ``hi`` + Weave ``en`` (Hinglish Latin query): different families — keep ``en``.

    Lourdu's #655 example: "Is my bill paid? nahi hua kya" is a Latin-script question;
    Weave answers ``en``, and Shield's ``hi`` is a cross-family disagreement the FSM must
    not take. Taking it would pin the schema to Hindi (Devanagari) and the body-script
    regenerate would be wasted.
    """
    generator = await _run(query="Is my bill paid? nahi hua kya", shield_language="hi")
    assert generator.languages_seen == ["en"]


async def test_fsm_keeps_weave_detection_for_a_romanised_indic_shield_called_en() -> None:
    """Shield ``en`` + Weave ``hi`` (romanised Hindi "mera bill kitna hai"): keep ``hi``.

    Latin is not a shared-script family here: Shield's pre-#617 ``en`` fallback for any
    Latin-dominated text must not overwrite Weave's romanised Hindi detection. Without
    this, #649's romanised-Indic answer would be refused.
    """
    generator = await _run(query="mera bill kitna hai", shield_language="en")
    assert generator.languages_seen == ["hi"]


async def test_fsm_keeps_weave_detection_when_shield_disagrees_on_a_devanagari_question() -> None:
    """Shield ``en`` + Weave ``hi`` on a Devanagari-dense question like "DTR फीडर का load
    80% है आज" — Weave recognises the Devanagari and names ``hi``; Shield's ``en`` is a
    cross-family disagreement the FSM must not take. The Latin fragments (``DTR``,
    ``load``) do not flip the answer language back to English."""
    generator = await _run(
        query="DTR फीडर का load 80% है आज", shield_language="en", deva_answer=True
    )
    assert generator.languages_seen == ["hi"]


async def test_fsm_prefers_shield_when_both_agree_on_the_same_specific_code() -> None:
    """Shield ``mr`` + Weave ``mr``: same code reaches the generator, one attempt."""
    generator = await _run(query="किती पैसे आहेत", shield_language="mr", deva_answer=True)
    assert generator.languages_seen == ["mr"]


async def test_fsm_falls_back_to_weave_detection_when_shield_had_no_guess() -> None:
    """Shield ``None`` (IndicLID unwired): Weave's own detection reaches the generator."""
    generator = await _run(query="मेरा बिल क्या है", shield_language=None, deva_answer=True)
    assert generator.languages_seen == ["hi"]
