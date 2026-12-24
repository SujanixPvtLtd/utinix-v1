"""Claude-only retrieval helpers (ADR 0030) on FakeChatModel: no network, no model."""

from __future__ import annotations

import json

import pytest

from utinix.cortex.claude_retrieval import (
    MAX_TERMS,
    ClaudeReranker,
    ClaudeSearchTerms,
    NoVectors,
    claude_only,
)
from utinix.cortex.errors import InvalidModelOutput
from utinix.cortex.fakes import FakeChatModel
from utinix.cortex.ports import ChatAlias, EmbedderPort, RerankerPort, SearchTermsPort


def grades(*pairs: tuple[int, int]) -> str:
    return json.dumps({"grades": [{"index": i, "grade": g} for i, g in pairs]})


async def test_no_vectors_gives_one_empty_vector_per_text() -> None:
    embedder = NoVectors()
    assert isinstance(embedder, EmbedderPort)
    assert await embedder.embed(["a", "b"], kind="document") == [(), ()]


def test_claude_only_reads_the_chat_model_switch() -> None:
    assert claude_only({"UTINIX_CHAT_MODEL": " Claude "})
    assert not claude_only({})
    assert not claude_only({"UTINIX_CHAT_MODEL": "forge"})


async def test_search_terms_are_cleaned_deduplicated_and_capped() -> None:
    reply = json.dumps(
        {"terms": [" earned leave ", "", "earned leave", *[f"t{i}" for i in range(9)]]}
    )
    model = FakeChatModel(script=[reply])
    terms = ClaudeSearchTerms(model)
    assert isinstance(terms, SearchTermsPort)

    got = await terms.terms("How many <b>days</b> of EL?")

    assert got[0] == "earned leave"
    assert len(got) == MAX_TERMS
    alias, messages, output = model.calls[0]
    assert alias is ChatAlias.SWIFT
    assert output is not None
    assert "&lt;b&gt;days&lt;/b&gt;" in messages[-1].content  # the question is data, not markup


async def test_search_terms_reply_that_is_not_json_is_bad_output() -> None:
    with pytest.raises(InvalidModelOutput):
        await ClaudeSearchTerms(FakeChatModel(script=["earned leave"])).terms("q")


async def test_rerank_scores_are_grades_over_ten_best_first() -> None:
    model = FakeChatModel(script=[grades((0, 2), (1, 9), (2, 6))])
    reranker = ClaudeReranker(model)
    assert isinstance(reranker, RerankerPort)

    hits = await reranker.rerank("q", ["a", "b", "c"], top_n=2)

    assert [(h.index, h.score) for h in hits] == [(1, 0.9), (2, 0.6)]
    assert '<passage index="2">c</passage>' in model.calls[0][1][-1].content


async def test_a_passage_the_model_skipped_scores_zero() -> None:
    hits = await ClaudeReranker(FakeChatModel(script=[grades((1, 7))])).rerank("q", ["a", "b"])
    assert [(h.index, h.score) for h in hits] == [(1, 0.7), (0, 0.0)]


@pytest.mark.parametrize(
    "reply",
    [grades((5, 7)), grades((0, 11)), json.dumps({"grades": [{"index": 0}]}), "{}", "nope"],
)
async def test_rerank_replies_out_of_shape_are_bad_output(reply: str) -> None:
    with pytest.raises(InvalidModelOutput):
        await ClaudeReranker(FakeChatModel(script=[reply])).rerank("q", ["a"])


async def test_rerank_of_nothing_calls_no_model() -> None:
    model = FakeChatModel()
    assert await ClaudeReranker(model).rerank("q", []) == []
    assert model.calls == []
