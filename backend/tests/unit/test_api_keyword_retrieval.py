"""VaultRetriever in Claude-only mode (ADR 0030): keyword searches on the lexical leg, no vector."""

from __future__ import annotations

from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from utinix.api.wiring import Source, VaultRetriever
from utinix.cortex.claude_retrieval import NoVectors
from utinix.cortex.fakes import FakeReranker, FakeSearchTerms
from utinix.vault.fakes import FakeChunk, FakeRetrieval
from utinix.vault.ports import RetrievalScope, RetrievedChunk
from utinix.weave import Lane

ORG, DOC = uuid4(), uuid4()


def chunk(content: str, audience: str = "billing") -> FakeChunk:
    return FakeChunk(
        chunk_id=uuid4(),
        org_id=ORG,
        document_version_id=uuid4(),
        content=content,
        embedding=(),  # stored without a vector
        audience=frozenset({audience}),
        status="effective",
        valid_from=datetime.now(UTC) - timedelta(days=30),
    )


@dataclass
class Recording:
    inner: FakeRetrieval
    calls: list[tuple[str, tuple[float, ...]]] = field(
        default_factory=list[tuple[str, tuple[float, ...]]]
    )

    async def retrieve(
        self,
        scope: RetrievalScope,
        text: str,
        dense: Sequence[float],
        as_of: datetime,
        k: int = 20,
    ) -> list[RetrievedChunk]:
        self.calls.append((text, tuple(dense)))
        return await self.inner.retrieve(scope, text, dense, as_of, k)


@dataclass
class Titles:
    async def describe(self, version_ids: Collection[UUID]) -> Mapping[UUID, Source]:
        return {v: Source(DOC, "Supply Code 2024") for v in version_ids}


def retriever(
    chunks: list[FakeChunk], terms: list[str]
) -> tuple[VaultRetriever, Recording, FakeSearchTerms]:
    store, searches = Recording(FakeRetrieval(chunks=chunks)), FakeSearchTerms(terms)
    port = VaultRetriever(store, NoVectors(), FakeReranker(), Titles(), org_id=ORG, terms=searches)
    return port, store, searches


async def ask(port: VaultRetriever, query: str, groups: frozenset[str]) -> list[str]:
    found = await port.retrieve(
        query=query, lane=Lane.POLICY, user_hash=b"", groups=groups, collections=frozenset()
    )
    return [e.text for e in found]


async def test_each_keyword_search_runs_without_a_vector_and_hits_are_merged() -> None:
    tamper, theft = chunk("meter tampering penalty"), chunk("energy theft penalty")
    port, store, searches = retriever([tamper, theft], ["meter tampering", "theft"])

    texts = await ask(port, "What is the fine for tampering", frozenset({"billing"}))

    assert set(texts) == {"meter tampering penalty", "energy theft penalty"}
    assert len(texts) == len(set(texts))  # a chunk found twice is one piece of evidence
    assert searches.questions == ["What is the fine for tampering"]
    assert [text for text, _ in store.calls] == [
        "What is the fine for tampering",
        "meter tampering",
        "theft",
    ]
    assert all(dense == () for _, dense in store.calls)


async def test_permissions_still_apply_to_every_keyword_search() -> None:
    port, _store, _terms = retriever([chunk("meter tampering penalty", "vigilance")], ["meter"])
    assert await ask(port, "tampering", frozenset({"billing"})) == []
