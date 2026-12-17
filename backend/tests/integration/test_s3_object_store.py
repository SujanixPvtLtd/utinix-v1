"""The SeaweedFS object store (ADR 0014) against a real SeaweedFS and the migrated Postgres."""

from __future__ import annotations

import hashlib
import re
import secrets
import time
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Final

import pytest
from botocore.exceptions import BotoCoreError, ClientError
from sqlalchemy import Engine, text
from sqlalchemy.ext.asyncio import AsyncEngine
from testcontainers.core.container import DockerContainer
from types_boto3_s3 import S3Client

from utinix.vault.api import (
    create_object_store_from_env,
    create_s3_object_store,
    prepare_object_buckets,
)
from utinix.vault.internal.objects import LocalObjectStore, s3_client

pytestmark = pytest.mark.integration

SEAWEEDFS_IMAGE: Final = "chrislusf/seaweedfs:4.58"  # Apache-2.0
KEY: Final = re.compile(r"^sha256/[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f]{64}$")


@pytest.fixture(scope="session")
def seaweed() -> Iterator[dict[str, str]]:
    """One SeaweedFS (master, volume, filer, S3 gateway) with an admin key, buckets created."""
    access, secret = "utinix-test", secrets.token_urlsafe(24)
    container = (
        DockerContainer(SEAWEEDFS_IMAGE)
        .with_env("AWS_ACCESS_KEY_ID", access)
        .with_env("AWS_SECRET_ACCESS_KEY", secret)
        .with_command("server -s3 -dir=/data -volume.max=0")
        .with_exposed_ports(8333)
    )
    with container:
        endpoint = f"http://{container.get_container_host_ip()}:{container.get_exposed_port(8333)}"
        settings = {"endpoint_url": endpoint, "access_key": access, "secret_key": secret}
        deadline = time.monotonic() + 60
        while True:  # the S3 gateway starts after the master, volume and filer
            try:
                prepare_object_buckets(**settings)
                break
            except (BotoCoreError, ClientError):
                if time.monotonic() > deadline:
                    raise
                time.sleep(1)
        yield settings


@pytest.fixture
def client(seaweed: dict[str, str]) -> S3Client:
    return s3_client(seaweed["endpoint_url"], seaweed["access_key"], seaweed["secret_key"])


def count_rows(engine: Engine, org_id: uuid.UUID) -> int:
    with engine.connect() as conn:
        return conn.execute(
            text("SELECT count(*) FROM storage.stored_object WHERE org_id = :o"), {"o": org_id}
        ).scalar_one()


async def test_put_lands_in_quarantine_once_and_reads_back(
    api_engine: AsyncEngine, migrated_engine: Engine, seaweed: dict[str, str], client: S3Client
) -> None:
    org_id = uuid.uuid4()
    store = create_s3_object_store(api_engine, org_id, **seaweed)
    data = b"Tariff order 2026-27, clause 6.3: readings every 30 days.\n" * 50
    first = await store.put(data, mime="text/plain", privacy_class="ORG")
    again = await store.put(data, mime="text/plain", privacy_class="ORG")
    assert first == again  # the same bytes in one org are one row
    assert count_rows(migrated_engine, org_id) == 1
    assert await store.get(first) == data
    digest = hashlib.sha256(data).hexdigest()
    key = f"sha256/{digest[:2]}/{digest[2:4]}/{digest}"
    head = client.head_object(Bucket="ut-quarantine", Key=key)
    assert head["ContentLength"] == len(data)
    with migrated_engine.connect() as conn:
        row = conn.execute(
            text("SELECT bucket, scan_status FROM storage.stored_object WHERE id = :i"),
            {"i": first},
        ).one()
    assert (row.bucket, row.scan_status) == ("ut-quarantine", "pending")


async def test_keys_carry_no_names_or_owners(
    api_engine: AsyncEngine, seaweed: dict[str, str], client: S3Client
) -> None:
    store = create_s3_object_store(api_engine, uuid.uuid4(), **seaweed)
    await store.put(b"Leave Rules 2024 for Priya Sen", mime="text/plain", privacy_class="PER")
    listed = client.list_objects_v2(Bucket="ut-quarantine").get("Contents", [])
    keys = [obj.get("Key", "") for obj in listed]
    assert keys
    assert all(KEY.fullmatch(k) for k in keys)


async def test_another_org_cannot_read_it(api_engine: AsyncEngine, seaweed: dict[str, str]) -> None:
    mine = create_s3_object_store(api_engine, uuid.uuid4(), **seaweed)
    object_id = await mine.put(b"HR circular C-17/2025", mime="text/plain", privacy_class="ORG")
    stranger = create_s3_object_store(api_engine, uuid.uuid4(), **seaweed)
    with pytest.raises(LookupError):
        await stranger.get(object_id)


async def test_damaged_bytes_are_an_error_not_an_answer(
    api_engine: AsyncEngine, seaweed: dict[str, str], client: S3Client
) -> None:
    store = create_s3_object_store(api_engine, uuid.uuid4(), **seaweed)
    data = b"Supply Code amendment 3"
    object_id = await store.put(data, mime="text/plain", privacy_class="ORG")
    digest = hashlib.sha256(data).hexdigest()
    key = f"sha256/{digest[:2]}/{digest[2:4]}/{digest}"
    client.put_object(Bucket="ut-quarantine", Key=key, Body=b"Supply Code amendment 4")
    with pytest.raises(ValueError, match="sha256"):
        await store.get(object_id)


async def test_bad_input_is_refused(api_engine: AsyncEngine, seaweed: dict[str, str]) -> None:
    store = create_s3_object_store(api_engine, uuid.uuid4(), **seaweed)
    with pytest.raises(ValueError, match="mime"):
        await store.put(b"x", mime="text", privacy_class="ORG")


def test_env_picks_the_store_and_refuses_half_a_config(
    api_engine: AsyncEngine, tmp_path: Path
) -> None:
    org_id = uuid.uuid4()
    assert isinstance(
        create_object_store_from_env(api_engine, org_id, {}, tmp_path), LocalObjectStore
    )
    with pytest.raises(ValueError, match="ACCESS_KEY"):
        create_object_store_from_env(
            api_engine, org_id, {"UTINIX_S3_ENDPOINT": "http://s3.internal:8333"}, tmp_path
        )
