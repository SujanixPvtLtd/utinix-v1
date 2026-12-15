"""In-memory fakes for Vault's ports, with the same semantics as the Postgres adapter.

Unit tests in other layers use these. Behaviour that differs from production is a bug here.

Owner: Vault (Indra).
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal
from uuid import UUID

from utinix.vault.ports import RRF_K, RetrievalScope, RetrievedChunk, require_aware

Status = Literal["draft", "effective", "superseded", "withdrawn"]


@dataclass(frozen=True, slots=True)
class FakeChunk:
    chunk_id: UUID
    org_id: UUID
    document_version_id: UUID
    content: str
    embedding: tuple[float, ...]
    audience: frozenset[str]
    status: Status
    valid_from: datetime
    valid_to: datetime | None = None  # None = open-ended, like '[from,)'
    clause_id: UUID | None = None

    def visible(self, scope: RetrievalScope, as_of: datetime) -> bool:
        in_force = self.valid_from <= as_of and (self.valid_to is None or as_of < self.valid_to)
        return (
            self.org_id == scope.org_id
            and bool(self.audience & scope.groups)
            and self.status == "effective"
            and in_force
        )


def _cosine(a: Sequence[float], b: Sequence[float]) -> float:
    norm = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return sum(x * y for x, y in zip(a, b, strict=True)) / norm if norm else 0.0


def _terms(text: str) -> set[str]:
    return {word for word in text.lower().split() if word}


@dataclass
class FakeRetrieval:
    """Implements `RetrievalPort`. Set `broken = True` to simulate a storage error."""

    chunks: list[FakeChunk] = field(default_factory=lambda: [])
    broken: bool = False

    async def retrieve(
        self,
        scope: RetrievalScope,
        text: str,
        dense: Sequence[float],
        as_of: datetime,
        k: int = 20,
    ) -> list[RetrievedChunk]:
        require_aware(as_of)
        if self.broken or not scope.groups:
            return []
        allowed = [c for c in self.chunks if c.visible(scope, as_of)]  # filter before both legs

        query = _terms(text)
        lexical = sorted(
            (c for c in allowed if query & _terms(c.content)),
            key=lambda c: -len(query & _terms(c.content)),
        )
        semantic = sorted(allowed, key=lambda c: -_cosine(dense, c.embedding))

        fused: dict[UUID, float] = {}
        for ranking in (lexical, semantic):
            for rank, chunk in enumerate(ranking, start=1):
                fused[chunk.chunk_id] = fused.get(chunk.chunk_id, 0.0) + 1.0 / (RRF_K + rank)

        by_id = {c.chunk_id: c for c in allowed}
        top = sorted(fused.items(), key=lambda item: -item[1])[:k]
        return [
            RetrievedChunk(
                chunk_id=chunk_id,
                document_version_id=by_id[chunk_id].document_version_id,
                clause_id=by_id[chunk_id].clause_id,
                content=by_id[chunk_id].content,
                score=score,
            )
            for chunk_id, score in top
        ]
