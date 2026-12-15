"""Ports Vault offers to other layers. See ADR 0006 for the retrieval rules.

Owner: Vault (Indra).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol
from uuid import UUID

RRF_K = 60  # reciprocal-rank fusion constant, shared by the SQL function and the fake


@dataclass(frozen=True, slots=True)
class RetrievalScope:
    """Who is asking. Built by Keystone from the verified session only (I-2), never from a body."""

    org_id: UUID
    groups: frozenset[str]


@dataclass(frozen=True, slots=True)
class RetrievedChunk:
    """One fused result. `content` is masked text (I-6); there is no unmasked copy anywhere."""

    chunk_id: UUID
    document_version_id: UUID
    clause_id: UUID | None
    content: str
    score: float


class RetrievalPort(Protocol):
    """The only door to document chunks (KN-17).

    Contract, identical for the Postgres adapter and the fake:
    - a chunk is returned only if it shares a group with `scope.groups`, belongs to
      `scope.org_id`, is `effective`, and its validity contains `as_of`;
    - the filter applies to the lexical and the dense leg **before** fusion;
    - empty groups return `[]`; any storage error returns `[]` (fail closed);
    - a naive `as_of` raises `ValueError` before any query runs.
    """

    async def retrieve(
        self,
        scope: RetrievalScope,
        text: str,
        dense: Sequence[float],
        as_of: datetime,
        k: int = 20,
    ) -> list[RetrievedChunk]: ...


def require_aware(as_of: datetime) -> None:
    """Reject naive datetimes: the as-of time decides which version is in force."""
    if as_of.tzinfo is None or as_of.utcoffset() is None:
        raise ValueError("as_of must be timezone-aware")
