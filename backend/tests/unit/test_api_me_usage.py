"""GET /api/v1/me/usage: the caller's own questions this month, India time (My usage)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, cast
from uuid import UUID, uuid4

import httpx
import yaml
from jsonschema import Draft202012Validator

from utinix.api.app import create_app
from utinix.api.dev_identity import Principal
from utinix.api.me_usage import month_start
from utinix.api.wiring import ChatServices
from utinix.conduit.fakes import FakeGateway
from utinix.cortex.fakes import FakeChatModel, FakeEmbedder, FakeReranker
from utinix.vault.fakes import FakeRetrieval, FakeUsageReader
from utinix.vault.ports import Requester

REPO = Path(__file__).resolve().parents[3]
CHAT = REPO / "contracts" / "openapi" / "chat.yaml"
ORG = UUID("0b3db4f6-2afe-503f-bb1f-37e7ecd948d9")
NOW = datetime(2026, 12, 29, 9, 0, tzinfo=UTC)  # 14:30 on 29 Dec in India


class FixedClock:
    def __init__(self, now: datetime) -> None:
        self._now = now

    def now(self) -> datetime:
        return self._now


class NoSources:
    async def describe(self, version_ids: object) -> dict[UUID, object]:
        del version_ids
        return {}


def build(usage: FakeUsageReader | None, now: datetime = NOW) -> ChatServices:
    return ChatServices(
        principal=Principal("user-1", ORG, frozenset({"billing"})),
        gateway=FakeGateway(model=FakeChatModel(script=[])),
        retrieval=FakeRetrieval(chunks=[]),
        embedder=FakeEmbedder(),
        reranker=FakeReranker(),
        sources=NoSources(),  # pyright: ignore[reportArgumentType] - never called here
        hmac_key=b"k" * 32,
        clock=FixedClock(now),
        usage=usage,
    )


async def get(services: ChatServices) -> httpx.Response:
    transport = httpx.ASGITransport(app=create_app(services))
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get("/api/v1/me/usage")


def contract_errors(body: object) -> list[str]:
    spec = cast("dict[str, Any]", yaml.safe_load(CHAT.read_text(encoding="utf-8")))
    schema = {"$ref": "#/components/schemas/Usage", "components": spec["components"]}
    validator: Any = Draft202012Validator(schema)  # jsonschema's stubs leave iter_errors untyped
    return [error.message for error in validator.iter_errors(body)]


async def test_only_the_callers_questions_this_month_are_counted() -> None:
    usage = FakeUsageReader()
    services = build(usage)
    me = services.requester_for(cast("Principal", services.principal))
    someone_else = Requester(org_id=ORG, user_id=uuid4())
    usage.ask(me, NOW - timedelta(hours=1))
    usage.ask(me, datetime(2026, 11, 30, 19, 0, tzinfo=UTC))  # 00:30 on 1 Dec in India: counted
    usage.ask(me, datetime(2026, 11, 30, 18, 0, tzinfo=UTC))  # 23:30 on 30 Nov in India: not
    usage.ask(someone_else, NOW)

    response = await get(services)

    assert response.status_code == 200
    body = response.json()
    assert body == {"since": "2026-12-01T00:00:00+05:30", "messages": {"used": 2}}
    assert contract_errors(body) == []
    assert response.headers["cache-control"] == "no-store"


async def test_no_limit_and_no_uncounted_cells_are_invented() -> None:
    body = (await get(build(FakeUsageReader()))).json()
    assert body["messages"] == {"used": 0}  # no monthly limit is set yet
    assert set(body) == {"since", "messages"}  # research and files are not counted yet


async def test_without_a_usage_store_the_route_answers_503() -> None:
    response = await get(build(None))
    assert response.status_code == 503
    assert response.json()["code"] == "usage_unavailable"


def test_the_month_starts_on_the_first_in_india() -> None:
    assert month_start(datetime(2027, 1, 31, 20, 0, tzinfo=UTC)).isoformat() == (
        "2027-02-01T00:00:00+05:30"  # 01:30 on 1 Feb in India is February already
    )


def test_the_route_is_in_the_contract() -> None:
    spec = cast("dict[str, Any]", yaml.safe_load(CHAT.read_text(encoding="utf-8")))
    operation = spec["paths"]["/api/v1/me/usage"]["get"]
    assert operation["operationId"] == "getMeUsage"
    assert spec["components"]["schemas"]["UsageCell"]["required"] == ["used"]
