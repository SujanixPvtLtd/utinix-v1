"""Vault's public surface: the only way other layers get Vault adapters.

Owner: Vault (Indra).
"""

from __future__ import annotations

import uuid
from collections.abc import Sequence
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from utinix.vault.internal.audit import PostgresAuditRepository
from utinix.vault.internal.chunks import PostgresChunkRepository
from utinix.vault.internal.conversations import (
    PostgresChatRepository,
    PostgresMessageRepository,
)
from utinix.vault.internal.gateway_requests import PostgresGatewayRequestRepository
from utinix.vault.internal.identity import PostgresSessionStore
from utinix.vault.internal.ingestion import (
    LocalObjectStore,
    PostgresIngestionQueue,
    PostgresKnowledgeIntake,
)
from utinix.vault.internal.retrieval import PostgresRetrieval
from utinix.vault.ports import (
    AuditRepository,
    ChatRepository,
    ChunkRepository,
    GatewayRequestRepository,
    IngestionQueue,
    KnowledgeIntake,
    MessageRepository,
    ObjectStore,
    RetrievalPort,
    SessionStore,
)


def create_engine(database_url: str) -> AsyncEngine:
    """An async engine for the `utinix` database, as a user in `utinix_api` or `utinix_worker`."""
    return create_async_engine(database_url, pool_pre_ping=True, pool_size=10, max_overflow=5)


def create_retrieval(engine: AsyncEngine) -> RetrievalPort:
    return PostgresRetrieval(engine)


def create_chunk_repository(engine: AsyncEngine) -> ChunkRepository:
    """For Lens and Relay workers. The engine's user must be in `utinix_worker`."""
    return PostgresChunkRepository(engine)


def create_gateway_request_repository(
    engine: AsyncEngine, org_id: uuid.UUID
) -> GatewayRequestRepository:
    """Conduit's request-log sink. The engine's user must be in `utinix_api`."""
    return PostgresGatewayRequestRepository(engine, org_id)


def create_audit_repository(audit_engine: AsyncEngine) -> AuditRepository:
    """Writer for the separate `utinix_audit` database; the user must be in `utinix_audit_writer`.

    Build `audit_engine` with `create_engine(audit_database_url)`: a different database and
    login from the application engine.
    """
    return PostgresAuditRepository(audit_engine)


def create_chat_repository(engine: AsyncEngine) -> ChatRepository:
    """For Weave. The engine's user must be in `utinix_api`."""
    return PostgresChatRepository(engine)


def create_message_repository(engine: AsyncEngine) -> MessageRepository:
    """For Weave. Text is `MaskedText` only (I-6). The engine's user must be in `utinix_api`."""
    return PostgresMessageRepository(engine)


def create_ingestion_queue(
    engine: AsyncEngine, org_id: uuid.UUID, roles: Sequence[str] = ()
) -> IngestionQueue:
    """Lens's job queue for one organisation.

    The API's engine is in `utinix_api` and passes the caller's roles (creating and reading jobs
    needs `knowledge_owner` or `platform_admin`); the worker's engine is in `utinix_worker`.
    """
    return PostgresIngestionQueue(engine, org_id, roles)


def create_knowledge_intake(
    engine: AsyncEngine, org_id: uuid.UUID, roles: Sequence[str] = ()
) -> KnowledgeIntake:
    """Collections and family documents. The worker (`utinix_worker`) uses all of it; the API
    (`utinix_api`, with a knowledge owner's roles) only looks collections up."""
    return PostgresKnowledgeIntake(engine, org_id, roles)


def create_object_store(engine: AsyncEngine, org_id: uuid.UUID, root: Path) -> ObjectStore:
    """Uploads on a local folder, recorded in `storage.stored_object` (P0, one machine).

    Uploading needs `utinix_api` (new objects land in `ut-quarantine`); reading works for
    `utinix_api` and `utinix_worker`.
    """
    return LocalObjectStore(engine, org_id, root)


def create_session_store(engine: AsyncEngine) -> SessionStore:
    """Keystone's sessions. The engine's user must be in `utinix_api`."""
    return PostgresSessionStore(engine)
