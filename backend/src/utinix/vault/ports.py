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


@dataclass(frozen=True, slots=True)
class NewChunk:
    """One chunk of a version being published. `content` must already be masked (I-6)."""

    content: str
    embedding: Sequence[float]
    audience: frozenset[str]
    clause_key: str | None = None


class ChunkRepository(Protocol):
    """The write path for Lens and Relay (runs as `utinix_worker`).

    `publish_version` is atomic: it closes the validity of the current version, its chunks and
    its clauses at `effective_from` and opens the new version from that instant, so retrieval
    never sees two current versions or none. Errors raise; writers must know they failed.
    """

    async def publish_version(
        self,
        org_id: UUID,
        document_id: UUID,
        chunks: Sequence[NewChunk],
        effective_from: datetime,
    ) -> UUID: ...


def validate_new_chunks(chunks: Sequence[NewChunk], effective_from: datetime) -> None:
    """Reject input that would create unreachable or over-shared chunks."""
    require_aware(effective_from)
    if not chunks:
        raise ValueError("a version needs at least one chunk")
    for chunk in chunks:
        if not chunk.audience or any(not g or "," in g for g in chunk.audience):
            raise ValueError("audience must be non-empty group names without commas")


class GatewayRequestRow(Protocol):
    """What Vault stores per gateway request (AD-GW-10). Numbers, enums and an HMAC; no content.

    Structural, so `conduit.ports.GatewayRequestRecord` fits without Vault importing Conduit
    (Vault sits below Conduit). The table's columns are kept in step with it by a test.
    """

    @property
    def request_id(self) -> UUID: ...
    @property
    def started_at(self) -> datetime: ...
    @property
    def route(self) -> str: ...
    @property
    def alias(self) -> str: ...
    @property
    def model(self) -> str | None: ...
    @property
    def user_hmac(self) -> str: ...
    @property
    def department(self) -> str | None: ...
    @property
    def reserved_tokens(self) -> int: ...
    @property
    def prompt_tokens(self) -> int: ...
    @property
    def completion_tokens(self) -> int: ...
    @property
    def latency_ms(self) -> int: ...
    @property
    def first_token_ms(self) -> int | None: ...
    @property
    def outcome(self) -> str: ...


class GatewayRequestRepository(Protocol):
    """Conduit's `GatewayRequestSink`: appends one row per request (runs as `utinix_api`).

    Rows are append-only. A naive `started_at` raises `ValueError` before any query; storage
    errors raise, and Conduit decides what to do (it logs and keeps serving).
    """

    async def write(self, record: GatewayRequestRow) -> None: ...
