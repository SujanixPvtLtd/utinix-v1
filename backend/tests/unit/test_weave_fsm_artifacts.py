"""FSM store-then-emit for Document and Code artifacts (ADR 0029 step 4).

The flow: the user's query is checked for intent; when it is Document or Code and the port
is wired, Weave saves the body (after I-4 verify for Document; after the Shield output rail
for Code from the general lane) and emits ``block {type:"art", artifactId}`` right before
``message.completed``. A store failure never interrupts the answer.
"""

from __future__ import annotations

import dataclasses

import pytest

from tests.unit._asserts import (
    good_chunk,
    good_output,
    make_ports,
    make_request,
    policy_classifier,
    tokens_for,
)
from utinix.weave.api import Lane, LaneDecision
from utinix.weave.fakes import (
    FakeArtifactWriter,
    FakeGeneralResponder,
    FakeGenerator,
    FakeLaneClassifier,
    FakeRetriever,
    FakeSafetyGate,
)
from utinix.weave.internal.events import BlockEvent, MessageCompleted, TextDelta
from utinix.weave.internal.fsm import run_chat_answer

pytestmark = pytest.mark.asyncio


async def test_document_intent_saves_and_emits_an_art_block() -> None:
    writer = FakeArtifactWriter()
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=FakeGenerator(
            token_batches=[tokens_for('{"verdict": ...}')],
            outputs=[good_output()],
        ),
    )
    ports = dataclasses.replace(ports, artifact_writer=writer)
    req = make_request(
        query="Summarise the maternity leave rule and save as a document.",
        lane_override=Lane.POLICY,
    )

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    art_blocks = [e for e in events if isinstance(e, BlockEvent) and e.block_type == "art"]
    completed_idx = next(i for i, e in enumerate(events) if isinstance(e, MessageCompleted))
    art_idx = next(
        i for i, e in enumerate(events) if isinstance(e, BlockEvent) and e.block_type == "art"
    )

    assert len(writer.calls) == 1
    call = writer.calls[0]
    assert call["type"] == "Document"
    assert call["chat_id"] == req.chat_id
    assert call["message_id"] == req.message_id
    assert "maternity" in str(call["body"]).lower()
    assert len(call["citations"]) == 1  # type: ignore[arg-type]
    # The art block sits BEFORE completed, so the chat shows the chip on the same message.
    assert art_blocks
    assert art_idx < completed_idx


async def test_no_intent_no_artifact() -> None:
    writer = FakeArtifactWriter()
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=FakeGenerator(
            token_batches=[tokens_for('{"verdict": ...}')],
            outputs=[good_output()],
        ),
    )
    ports = dataclasses.replace(ports, artifact_writer=writer)
    req = make_request(query="What is maternity leave?", lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert writer.calls == []
    assert not any(isinstance(e, BlockEvent) and e.block_type == "art" for e in events)


async def test_document_intent_without_writer_leaves_the_answer_alone() -> None:
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=FakeGenerator(
            token_batches=[tokens_for('{"verdict": ...}')],
            outputs=[good_output()],
        ),
    )
    # artifact_writer stays None (default).
    req = make_request(
        query="Make this a document.",
        lane_override=Lane.POLICY,
    )

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert not any(isinstance(e, BlockEvent) and e.block_type == "art" for e in events)
    # Answer still lands.
    assert any(isinstance(e, TextDelta) for e in events)


async def test_store_failure_never_interrupts_the_answer() -> None:
    writer = FakeArtifactWriter(fail=OSError("db down"))
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=FakeGenerator(
            token_batches=[tokens_for('{"verdict": ...}')],
            outputs=[good_output()],
        ),
    )
    ports = dataclasses.replace(ports, artifact_writer=writer)
    req = make_request(
        query="Put this in a document.",
        lane_override=Lane.POLICY,
    )

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    # The answer still lands; the art chip is just missing; a notice names the loss
    # (Lourdu, #549 review: no silent swallow, user sees that the save failed).
    completed = [e for e in events if isinstance(e, MessageCompleted)]
    assert completed
    assert completed[0].outcome == "answered"
    assert not any(isinstance(e, BlockEvent) and e.block_type == "art" for e in events)
    notices = [e for e in events if isinstance(e, BlockEvent) and e.block_type == "notice"]
    assert any(
        n.block["kind"] == "info" and "artifact" in str(n.block["text"]).lower() for n in notices
    )


async def test_code_store_failure_emits_notice_and_keeps_the_answer() -> None:
    """Lourdu, #549: the Code artifact path has the same no-silent-swallow contract."""
    writer = FakeArtifactWriter(fail=ConnectionError("gateway reset"))
    ports = make_ports(
        classifier=FakeLaneClassifier(decision=LaneDecision(lane=Lane.CHIT_CHAT)),
        generator=FakeGenerator(outputs=[good_output()]),
    )
    ports = dataclasses.replace(
        ports,
        artifact_writer=writer,
        general=FakeGeneralResponder(parts=("print('hi')",)),
    )
    req = make_request(query="write some python for me")

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    completed = [e for e in events if isinstance(e, MessageCompleted)]
    assert completed
    assert completed[0].outcome == "answered"
    assert not any(isinstance(e, BlockEvent) and e.block_type == "art" for e in events)
    notices = [e for e in events if isinstance(e, BlockEvent) and e.block_type == "notice"]
    assert any(
        n.block["kind"] == "info" and "artifact" in str(n.block["text"]).lower() for n in notices
    )


async def test_code_intent_from_general_saves_and_emits() -> None:
    writer = FakeArtifactWriter()
    # General-chat (chit_chat) lane routes to the general responder.
    ports = make_ports(
        classifier=FakeLaneClassifier(decision=LaneDecision(lane=Lane.CHIT_CHAT)),
        retriever=FakeRetriever(),
        generator=FakeGenerator(),  # unused on the general path
    )
    ports = dataclasses.replace(
        ports,
        artifact_writer=writer,
        general=FakeGeneralResponder(),
        rich_answers=False,
    )
    req = make_request(
        query="Write the SQL to count overdue invoices.",
        lane_override=Lane.CHIT_CHAT,
    )

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert len(writer.calls) == 1
    call = writer.calls[0]
    assert call["type"] == "Code"
    assert call["citations"] == ()  # Code has no sources (ADR 0021)
    completed_idx = next(i for i, e in enumerate(events) if isinstance(e, MessageCompleted))
    art_idx = next(
        i for i, e in enumerate(events) if isinstance(e, BlockEvent) and e.block_type == "art"
    )
    assert art_idx < completed_idx


async def test_code_intent_without_writer_leaves_general_chat_alone() -> None:
    ports = make_ports(
        classifier=FakeLaneClassifier(decision=LaneDecision(lane=Lane.CHIT_CHAT)),
        retriever=FakeRetriever(),
        generator=FakeGenerator(),
    )
    ports = dataclasses.replace(ports, general=FakeGeneralResponder(), rich_answers=False)
    req = make_request(query="Write the SQL for this.", lane_override=Lane.CHIT_CHAT)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert not any(isinstance(e, BlockEvent) and e.block_type == "art" for e in events)


async def test_code_intent_refuses_with_unsafe_output_when_shield_would_redact() -> None:
    """Lead ADR 0029 decision 3: Code is never rewritten, since that would corrupt
    literals. A Shield PII hit on a Code reply refuses the whole message with
    ``unsafe_output`` BEFORE any text is emitted — so nothing PII-shaped reaches the
    chat or the artifact store."""
    writer = FakeArtifactWriter()
    safety = FakeSafetyGate(answer_mask=lambda s: s.replace("98765", "[REDACTED]"))
    ports = make_ports(
        classifier=FakeLaneClassifier(decision=LaneDecision(lane=Lane.CHIT_CHAT)),
        retriever=FakeRetriever(),
        generator=FakeGenerator(),
    )
    ports = dataclasses.replace(
        ports,
        artifact_writer=writer,
        general=FakeGeneralResponder(parts=("SELECT * FROM users WHERE phone='98765';",)),
        safety=safety,
        rich_answers=False,
    )
    req = make_request(
        query="Write the SQL that joins our customer phone 98765.",
        lane_override=Lane.CHIT_CHAT,
    )

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert writer.calls == []
    assert not any(isinstance(e, BlockEvent) and e.block_type == "art" for e in events)
    # No text leaves, since the whole reply would have carried the masked literal.
    assert not any(isinstance(e, TextDelta) for e in events)
    completed = [e for e in events if isinstance(e, MessageCompleted)]
    assert completed
    assert completed[0].outcome == "refused"
    assert completed[0].refusal_type == "unsafe_output"
