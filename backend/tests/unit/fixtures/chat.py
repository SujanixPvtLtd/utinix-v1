"""The chat endpoint on fakes: one policy document that the group `billing` may read, for the tests
of every route that needs a working chat."""

from __future__ import annotations

import json
from collections.abc import Collection, Mapping
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, cast
from uuid import UUID, uuid4

import httpx
import jsonschema

from utinix.api.app import create_app
from utinix.api.dev_identity import Principal
from utinix.api.wiring import ChatServices, Source
from utinix.conduit.fakes import FakeGateway
from utinix.cortex.fakes import FakeChatModel, FakeEmbedder, FakeReranker
from utinix.vault.fakes import FakeChunk, FakeConversations, FakeMessageEventBuffer, FakeRetrieval

REPO = Path(__file__).resolve().parents[4]
EVENTS = json.loads((REPO / "contracts/sse/events.schema.json").read_text(encoding="utf-8"))
ORG = uuid4()
VERSION = uuid4()
DOCUMENT = uuid4()
CHUNK = uuid4()
TEXT = (
    "Clause 4.2. The penalty for meter tampering is three times the assessed energy charge "
    "for the period of tampering."
)
QUESTION = "What is the penalty for meter tampering"
LANE = json.dumps({"lane": "policy", "as_of": None})


def answer(
    quote: str = "The penalty for meter tampering is three times the assessed energy charge",
    body: str = "Three times the assessed energy charge [1].",
    language: str = "en",
) -> str:
    return json.dumps(
        {
            "verdict": {
                "kind": "answered",
                "quotes": [{"chunk_id": "S1", "text": quote}],
                "answer": body,
                "refs": [1],
                "language": language,
            }
        }
    )


class Sources:
    def __init__(self, known: Mapping[UUID, Source]) -> None:
        self.known = known

    async def describe(self, version_ids: Collection[UUID]) -> Mapping[UUID, Source]:
        return {v: self.known[v] for v in version_ids if v in self.known}


async def services(  # noqa: PLR0913 - keyword-only test knobs past the replies
    *replies: str,
    groups: frozenset[str] = frozenset({"billing"}),
    principal: bool = True,
    known: bool = True,
    messages: FakeConversations | None = None,
    events: FakeMessageEventBuffer | None = None,
    page: int | None = None,
) -> ChatServices:
    embedder = FakeEmbedder()
    [vector] = await embedder.embed([TEXT], kind="document")
    chunk = FakeChunk(
        chunk_id=CHUNK,
        org_id=ORG,
        document_version_id=VERSION,
        content=TEXT,
        embedding=vector,
        audience=frozenset({"billing"}),
        status="effective",
        valid_from=datetime.now(UTC) - timedelta(days=30),
        page_start=page,
        page_end=page,
    )
    return ChatServices(
        principal=Principal("user-1", ORG, groups) if principal else None,
        gateway=FakeGateway(model=FakeChatModel(script=list(replies))),
        retrieval=FakeRetrieval(chunks=[chunk]),
        embedder=embedder,
        reranker=FakeReranker(),
        sources=Sources({VERSION: Source(DOCUMENT, "Supply Code 2024")} if known else {}),
        hmac_key=b"k" * 32,
        chats=messages,  # one Vault store holds both, as in the server
        messages=messages,
        events=events,
    )


async def post(
    chat: ChatServices | None, body: object, chat_id: str | None = None
) -> httpx.Response:
    transport = httpx.ASGITransport(app=create_app(chat))
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(
            f"/api/v1/chats/{chat_id or uuid4()}/messages",
            content=json.dumps(body),
            headers={"Content-Type": "application/json"},
        )


def events(response: httpx.Response) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for frame in response.text.strip().split("\n\n"):
        fields = dict(line.split(": ", 1) for line in frame.splitlines())
        event = cast("dict[str, Any]", json.loads(fields["data"]))
        assert fields["event"] == event["type"]
        assert fields["id"] == str(event["seq"])
        jsonschema.validate(event, EVENTS)
        out.append(event)
    return out
