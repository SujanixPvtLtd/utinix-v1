"""Vault's public surface: the only way other layers get Vault adapters.

Owner: Vault (Indra).
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from utinix.vault.internal.retrieval import PostgresRetrieval
from utinix.vault.ports import RetrievalPort


def create_engine(database_url: str) -> AsyncEngine:
    """An async engine for the `utinix` database. The URL's user must be in `utinix_api`."""
    return create_async_engine(database_url, pool_pre_ping=True, pool_size=10, max_overflow=5)


def create_retrieval(engine: AsyncEngine) -> RetrievalPort:
    return PostgresRetrieval(engine)
