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
    bad_output,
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
from utinix.weave.ports import PortFailure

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


async def test_document_store_failure_never_interrupts_the_answer() -> None:
    """A storage outage (adapter raises ``PortFailure``) leaves the answer intact and
    a notice on the message (Lourdu, #549 review: no silent swallow, user sees the loss)."""
    writer = FakeArtifactWriter(
        fail=PortFailure(code="artifact_unavailable", refusal_type=None),
    )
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

    completed = [e for e in events if isinstance(e, MessageCompleted)]
    assert completed
    assert completed[0].outcome == "answered"
    assert not any(isinstance(e, BlockEvent) and e.block_type == "art" for e in events)
    notices = [e for e in events if isinstance(e, BlockEvent) and e.block_type == "notice"]
    assert any(
        n.block["kind"] == "info" and "artifact" in str(n.block["text"]).lower() for n in notices
    )


async def test_document_store_failure_on_missing_chat_emits_notice() -> None:
    """``LookupError`` (chat not this user's) stays distinct from ``PortFailure`` so the
    operator can tell a bad request from an outage, but to the user both surface the same
    notice and the answer still lands."""
    writer = FakeArtifactWriter(fail=LookupError("chat not found for this user"))
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=FakeGenerator(
            token_batches=[tokens_for('{"verdict": ...}')],
            outputs=[good_output()],
        ),
    )
    ports = dataclasses.replace(ports, artifact_writer=writer)
    req = make_request(query="Save as document please.", lane_override=Lane.POLICY)

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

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
    writer = FakeArtifactWriter(
        fail=PortFailure(code="artifact_unavailable", refusal_type=None),
    )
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


async def test_document_quote_fails_verify_refuses_and_never_stores() -> None:
    """When the Document's quote fails verification, the FSM regenerates once, then refuses
    (NOT_FOUND) and the writer is never called — a partially-grounded artifact must never
    reach storage (I-4, ADR 0029 decision 4). Missing from #536 per Lourdu's #549 review."""
    writer = FakeArtifactWriter()
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        # Both attempts return a verdict whose quote is not in the chunk; verify fails;
        # the FSM runs the ``_MAX_ATTEMPTS`` loop, then falls through to a refusal.
        generator=FakeGenerator(
            token_batches=[tokens_for('{"verdict": ...}'), tokens_for('{"verdict": ...}')],
            outputs=[bad_output(), bad_output()],
        ),
    )
    ports = dataclasses.replace(ports, artifact_writer=writer)
    req = make_request(
        query="Summarise the maternity leave rule and save as a document.",
        lane_override=Lane.POLICY,
    )

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    completed = [e for e in events if isinstance(e, MessageCompleted)]
    assert completed
    assert completed[0].outcome == "refused"
    assert writer.calls == []
    assert not any(isinstance(e, BlockEvent) and e.block_type == "art" for e in events)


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


async def test_code_shield_masked_is_shown_but_never_saved() -> None:
    """Shield review on #549: masked code is broken code, so it is never saved as a Code
    artifact; the chat still shows Shield's masked reply, as with artifacts off, and a
    notice says why the chip is missing. The raw literal reaches neither."""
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
    shown = "".join(e.text for e in events if isinstance(e, TextDelta))
    assert "98765" not in shown
    assert "[REDACTED]" in shown
    notices = [e for e in events if isinstance(e, BlockEvent) and e.block_type == "notice"]
    assert any("wasn't saved" in str(n.block["text"]) for n in notices)
    completed = [e for e in events if isinstance(e, MessageCompleted)]
    assert completed
    assert completed[0].outcome == "answered"


async def test_document_title_and_body_come_from_shields_masked_text() -> None:
    """#549 review (I-6): the title was built from the model's raw answer, so a number Shield
    masks on the first line was stored unmasked as the artifact title."""
    writer = FakeArtifactWriter()
    ports = make_ports(
        classifier=policy_classifier(),
        retriever=FakeRetriever(chunks=[good_chunk()]),
        generator=FakeGenerator(
            token_batches=[tokens_for('{"verdict": ...}')],
            outputs=[good_output()],  # "Eligible staff get 180 days of maternity leave."
        ),
    )
    ports = dataclasses.replace(
        ports,
        artifact_writer=writer,
        safety=FakeSafetyGate(answer_mask=lambda s: s.replace("180", "XXX")),
    )
    req = make_request(
        query="Summarise the maternity leave rule and save as a document.",
        lane_override=Lane.POLICY,
    )

    _ = [e async for e in run_chat_answer(request=req, ports=ports)]

    assert len(writer.calls) == 1
    title, body = str(writer.calls[0]["title"]), str(writer.calls[0]["body"])
    assert "180" not in title
    assert "XXX" in title
    assert "180" not in body


async def test_code_intent_without_writer_is_not_refused() -> None:
    """#549 review: with artifacts off, a Code-looking question is ordinary chat: Shield's
    masked reply is shown, not an ``unsafe_output`` refusal."""
    ports = make_ports(
        classifier=FakeLaneClassifier(decision=LaneDecision(lane=Lane.CHIT_CHAT)),
        retriever=FakeRetriever(),
        generator=FakeGenerator(),
    )
    ports = dataclasses.replace(
        ports,
        general=FakeGeneralResponder(parts=("SELECT * FROM users WHERE phone='98765';",)),
        safety=FakeSafetyGate(answer_mask=lambda s: s.replace("98765", "[REDACTED]")),
        rich_answers=False,
    )
    req = make_request(
        query="Write the SQL that joins our customer phone 98765.",
        lane_override=Lane.CHIT_CHAT,
    )

    events = [e async for e in run_chat_answer(request=req, ports=ports)]

    completed = [e for e in events if isinstance(e, MessageCompleted)]
    assert completed[0].outcome != "refused"
    shown = "".join(e.text for e in events if isinstance(e, TextDelta))
    assert "98765" not in shown
