"""The one Postgres fixture for integration and leak tests.

Starts a throwaway pgvector container, migrates it to head with the real Alembic scripts, and
hands tests a SQLAlchemy engine. It never falls back to an existing server (see tests/conftest.py).
"""

from __future__ import annotations

import asyncio
import os
from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, create_engine
from testcontainers.community.postgres import PostgresContainer

# pgvector 0.8.7 on Postgres 17, as pinned in plan 03 section 3; bump together with deploy/.
PG_IMAGE = os.environ.get("UTINIX_TEST_PG_IMAGE", "pgvector/pgvector:0.8.7-pg17")
BACKEND_DIR = Path(__file__).resolve().parents[2]


def pytest_asyncio_loop_factories(
    config: pytest.Config, item: pytest.Item
) -> dict[str, Callable[[], asyncio.AbstractEventLoop]]:
    """psycopg's async mode needs a selector loop (Windows defaults to proactor)."""
    return {"selector": asyncio.SelectorEventLoop}


def alembic_config() -> Config:
    return Config(str(BACKEND_DIR / "alembic.ini"))


@pytest.fixture(scope="session")
def pg_container() -> Iterator[PostgresContainer]:
    with PostgresContainer(PG_IMAGE, driver="psycopg") as container:
        yield container


@pytest.fixture(scope="session")
def migrated_engine(pg_container: PostgresContainer) -> Iterator[Engine]:
    engine = create_engine(pg_container.get_connection_url())
    config = alembic_config()
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    yield engine
    engine.dispose()
