"""The chat-shell endpoints over fakes: /me, chat CRUD, history.

Each route is exercised through FastAPI's TestClient against ``create_app`` wired with Vault's
``FakeConversations``. The real endpoints are thin, so these tests pin shape (what the SPA
needs) and visibility (I-5 — another user cannot see this user's chats).
"""

from __future__ import annotations

from collections.abc import Collection, Mapping
from pathlib import Path
from typing import Any, cast
from uuid import UUID, uuid4

import httpx
import pytest
import yaml

from utinix.api.app import create_app
from utinix.api.dev_identity import Principal
from utinix.api.wiring import ChatServices, Source
from utinix.conduit.fakes import FakeGateway
from utinix.contracts.text import MaskedText
from utinix.cortex.fakes import FakeChatModel, FakeEmbedder, FakeReranker
from utinix.vault.fakes import FakeConversations, FakeRetrieval

REPO = Path(__file__).resolve().parents[3]
ORG = uuid4()


def _services(
    *,
    principal: Principal | None,
    chats: FakeConversations | None = None,
) -> ChatServices:
    """Build a ChatServices with the pieces these routes need. Weave-side ports are present
    (so /me and the chat routes can share one app) but not exercised."""
    conv = chats or FakeConversations()
    return ChatServices(
        principal=principal,
        gateway=FakeGateway(model=FakeChatModel(script=[])),
        retrieval=FakeRetrieval(chunks=[]),
        embedder=FakeEmbedder(),
        reranker=FakeReranker(),
        sources=_EmptySources(),
        hmac_key=b"k" * 32,
        chats=conv,
        messages=conv,
    )


class _EmptySources:
    async def describe(self, version_ids: Collection[UUID]) -> Mapping[UUID, Source]:
        del version_ids
        return {}


def _client(services: ChatServices) -> httpx.AsyncClient:
    app = create_app(chat=services)
    transport = httpx.ASGITransport(app=cast("Any", app))
    return httpx.AsyncClient(transport=transport, base_url="http://testserver")


# /me is served by auth.py since Keystone #71 landed; these tests moved with it.


@pytest.mark.asyncio
async def test_create_chat_derives_title_from_prompt_and_returns_summary() -> None:
    principal = Principal("alice", ORG, frozenset({"billing"}))
    async with _client(_services(principal=principal)) as client:
        response = await client.post(
            "/api/v1/chats", json={"prompt": "What is the penalty for meter tampering?"}
        )
    assert response.status_code == 201
    body = response.json()
    assert body["title"] == "What is the penalty for meter tampering?"
    assert body["starred"] is False
    assert body["when"] == "today"
    assert body["id"]  # uuid string


@pytest.mark.asyncio
async def test_create_chat_prefers_explicit_title_over_prompt() -> None:
    principal = Principal("alice", ORG, frozenset({"billing"}))
    async with _client(_services(principal=principal)) as client:
        response = await client.post(
            "/api/v1/chats", json={"prompt": "ignored prompt", "title": "Policy intake"}
        )
    assert response.status_code == 201
    assert response.json()["title"] == "Policy intake"


@pytest.mark.asyncio
async def test_create_chat_rejects_unknown_fields() -> None:
    principal = Principal("alice", ORG, frozenset({"billing"}))
    async with _client(_services(principal=principal)) as client:
        response = await client.post("/api/v1/chats", json={"prompt": "hi", "weird": "no"})
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_request"


@pytest.mark.asyncio
async def test_list_chats_returns_this_users_chats_only() -> None:
    conv = FakeConversations()
    alice = Principal("alice", ORG, frozenset({"billing"}))
    bob = Principal("bob", ORG, frozenset({"billing"}))
    alice_services = _services(principal=alice, chats=conv)
    bob_services = _services(principal=bob, chats=conv)
    async with _client(alice_services) as client:
        await client.post("/api/v1/chats", json={"prompt": "Alice chat"})
    async with _client(bob_services) as client:
        await client.post("/api/v1/chats", json={"prompt": "Bob chat"})

    async with _client(alice_services) as client:
        response = await client.get("/api/v1/chats")
    items = response.json()["items"]
    titles = {row["title"] for row in items}
    assert titles == {"Alice chat"}


@pytest.mark.asyncio
async def test_list_chats_archived_tab_is_empty_until_feature_lands() -> None:
    principal = Principal("alice", ORG, frozenset({"billing"}))
    async with _client(_services(principal=principal)) as client:
        await client.post("/api/v1/chats", json={"prompt": "Visible"})
        response = await client.get("/api/v1/chats", params={"tab": "archived"})
    assert response.status_code == 200
    assert response.json()["items"] == []


@pytest.mark.asyncio
async def test_get_chat_returns_history_with_the_summary() -> None:
    principal = Principal("alice", ORG, frozenset({"billing"}))
    services = _services(principal=principal)
    # Seed one chat and one message through the fake so the route can return history.
    requester = services.requester_for(principal)
    assert services.chats is not None
    assert services.messages is not None
    chat_id = await services.chats.create(requester, MaskedText("Transferred chat"))
    await services.messages.add_user_message(
        requester, chat_id, MaskedText("How many days of casual leave?")
    )

    async with _client(services) as client:
        response = await client.get(f"/api/v1/chats/{chat_id}")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == str(chat_id)
    assert body["title"] == "Transferred chat"
    assert len(body["messages"]) == 1
    message = body["messages"][0]
    assert message["role"] == "user"
    assert message["text"] == "How many days of casual leave?"


@pytest.mark.asyncio
async def test_get_chat_returns_404_for_another_users_chat() -> None:
    conv = FakeConversations()
    alice = Principal("alice", ORG, frozenset({"billing"}))
    bob = Principal("bob", ORG, frozenset({"billing"}))
    alice_services = _services(principal=alice, chats=conv)
    async with _client(alice_services) as client:
        created = (await client.post("/api/v1/chats", json={"prompt": "Alice chat"})).json()
    async with _client(_services(principal=bob, chats=conv)) as client:
        response = await client.get(f"/api/v1/chats/{created['id']}")
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


@pytest.mark.asyncio
async def test_get_chat_returns_400_for_a_malformed_id() -> None:
    principal = Principal("alice", ORG, frozenset({"billing"}))
    async with _client(_services(principal=principal)) as client:
        response = await client.get("/api/v1/chats/not-a-uuid")
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_delete_chat_hides_it_from_list() -> None:
    principal = Principal("alice", ORG, frozenset({"billing"}))
    services = _services(principal=principal)
    async with _client(services) as client:
        created = (await client.post("/api/v1/chats", json={"prompt": "doomed"})).json()
        deleted = await client.delete(f"/api/v1/chats/{created['id']}")
        after = (await client.get("/api/v1/chats")).json()
    assert deleted.status_code == 204
    assert after["items"] == []


@pytest.mark.asyncio
async def test_delete_chat_is_safe_to_repeat() -> None:
    """Idempotent delete: second DELETE on the same id still returns 204, not 404."""
    principal = Principal("alice", ORG, frozenset({"billing"}))
    services = _services(principal=principal)
    async with _client(services) as client:
        created = (await client.post("/api/v1/chats", json={"prompt": "doomed"})).json()
        first = await client.delete(f"/api/v1/chats/{created['id']}")
        second = await client.delete(f"/api/v1/chats/{created['id']}")
    assert first.status_code == 204
    assert second.status_code == 204


@pytest.mark.asyncio
async def test_contract_declares_create_chat() -> None:
    """The OpenAPI spec names ``createChat`` so the generated client gains it."""
    spec = yaml.safe_load((REPO / "contracts/openapi/chat.yaml").read_text(encoding="utf-8"))
    assert spec["paths"]["/api/v1/chats"]["post"]["operationId"] == "createChat"


@pytest.mark.asyncio
async def test_services_without_chat_store_answer_503() -> None:
    """When the chat repositories are not wired, chat list returns 503, not 200 with [] (I-5)."""
    principal = Principal("alice", ORG, frozenset({"billing"}))
    services = ChatServices(
        principal=principal,
        gateway=FakeGateway(model=FakeChatModel(script=[])),
        retrieval=FakeRetrieval(chunks=[]),
        embedder=FakeEmbedder(),
        reranker=FakeReranker(),
        sources=_EmptySources(),
        hmac_key=b"k" * 32,
    )
    async with _client(services) as client:
        response = await client.get("/api/v1/chats")
    assert response.status_code == 503
    assert response.json()["code"] == "chat_store_unavailable"


@pytest.mark.asyncio
async def test_history_is_capped() -> None:
    """A chat with many messages must not spill all of them into one response (I-1 safety)."""
    principal = Principal("alice", ORG, frozenset({"billing"}))
    services = _services(principal=principal)
    requester = services.requester_for(principal)
    assert services.chats is not None
    assert services.messages is not None
    chat_id = await services.chats.create(requester, MaskedText("Transcript"))
    for i in range(205):
        await services.messages.add_user_message(requester, chat_id, MaskedText(f"m{i}"))
    async with _client(services) as client:
        response = await client.get(f"/api/v1/chats/{chat_id}")
    assert response.status_code == 200
    assert len(response.json()["messages"]) <= 200
