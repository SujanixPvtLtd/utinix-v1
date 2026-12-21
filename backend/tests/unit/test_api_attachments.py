"""Chat-attached uploads end to end on fakes (ADR 0023 step 6).

The route is glue: MIME sniff → Shield scan → ObjectStore.put → AttachmentRepository.create.
These tests drive it through the real FastAPI stack with fakes behind each port, so a wiring
regression is caught the same way a logic regression is.
"""

from __future__ import annotations

import dataclasses
import io
import zipfile
from typing import Any
from uuid import uuid4

import httpx
import pytest

from tests.unit.test_api_chat import services
from utinix.api.app import create_app
from utinix.api.wiring import ChatServices
from utinix.vault.fakes import FakeAttachmentRepository, FakeConversations, FakeObjectStore
from utinix.vault.ports import ATTACHMENT_MIME

PDF_MIME = ATTACHMENT_MIME["pdf"]
DOCX_MIME = ATTACHMENT_MIME["docx"]
TXT_MIME = ATTACHMENT_MIME["txt"]
JSON_MIME = ATTACHMENT_MIME["json"]

EICAR = b"X5O!P%@AP[4\\PZX54(P^)7CC)7}$" + b"EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"


def _pdf(body: bytes = b"1 0 obj\n<< /Type /Catalog >>\nendobj\n") -> bytes:
    return b"%PDF-1.4\n" + body + b"%%EOF\n"


def _docx(extra: dict[str, bytes] | None = None) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as archive:
        archive.writestr("[Content_Types].xml", b"<?xml version='1.0'?><Types/>")
        archive.writestr("word/document.xml", b"<?xml version='1.0'?><document/>")
        for name, body in (extra or {}).items():
            archive.writestr(name, body)
    return buf.getvalue()


async def _wire(messages: FakeConversations | None = None) -> ChatServices:
    base = await services()
    store = messages if messages is not None else FakeConversations()
    return dataclasses.replace(
        base,
        chats=store,
        messages=store,
        attachments=FakeAttachmentRepository(),
        objects=FakeObjectStore(),
    )


async def _new_chat(chat: ChatServices) -> str:
    transport = httpx.ASGITransport(app=create_app(chat))
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        reply = await client.post(
            "/api/v1/chats",
            content=b'{"prompt": "hi", "tools": []}',
            headers={"Content-Type": "application/json"},
        )
    assert reply.status_code == 201
    body: dict[str, Any] = reply.json()
    return str(body["id"])


async def _upload(
    chat: ChatServices,
    chat_id: str,
    name: str,
    payload: bytes,
    mime: str,
) -> httpx.Response:
    transport = httpx.ASGITransport(app=create_app(chat))
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(
            f"/api/v1/chats/{chat_id}/attachments",
            files={"file": (name, payload, mime)},
        )


async def _list(chat: ChatServices, chat_id: str) -> httpx.Response:
    transport = httpx.ASGITransport(app=create_app(chat))
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get(f"/api/v1/chats/{chat_id}/attachments")


@pytest.mark.parametrize(
    ("name", "payload", "mime", "expected_kind"),
    [
        ("claim.pdf", _pdf(), PDF_MIME, "pdf"),
        ("policy.docx", _docx(), DOCX_MIME, "docx"),
        ("notes.txt", b"hello world", TXT_MIME, "txt"),
        ("data.json", b'{"a": 1}', JSON_MIME, "json"),
    ],
)
async def test_a_clean_upload_of_each_kind_is_stored_pending(
    name: str, payload: bytes, mime: str, expected_kind: str
) -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    reply = await _upload(chat, chat_id, name, payload, mime)
    assert reply.status_code == 201
    body = reply.json()
    assert body["chatId"] == chat_id
    assert body["kind"] == expected_kind
    assert body["status"] == "pending"
    assert body["filename"] == name
    assert body["sizeBytes"] == len(payload)


async def test_uploading_the_same_bytes_twice_returns_the_same_row() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    first = await _upload(chat, chat_id, "a.pdf", _pdf(), PDF_MIME)
    second = await _upload(chat, chat_id, "a.pdf", _pdf(), PDF_MIME)
    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["id"] == second.json()["id"]


async def test_the_declared_mime_is_ignored_when_the_bytes_are_something_else() -> None:
    # Claim it's a PDF, upload a DOCX: sniff wins, upload lands as DOCX.
    chat = await _wire()
    chat_id = await _new_chat(chat)
    reply = await _upload(chat, chat_id, "fake.pdf", _docx(), PDF_MIME)
    assert reply.status_code == 201
    assert reply.json()["kind"] == "docx"


async def test_an_unknown_file_type_is_refused_as_415() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    # PNG magic header: not in the attachment whitelist.
    payload = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    reply = await _upload(chat, chat_id, "pic.png", payload, "image/png")
    assert reply.status_code == 415
    assert reply.json()["code"] == "unsupported_media_type"


async def test_an_eicar_payload_is_refused_as_422() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    reply = await _upload(chat, chat_id, "test.txt", EICAR, TXT_MIME)
    assert reply.status_code == 422
    assert reply.json()["code"] == "malware_eicar"


async def test_a_macro_docx_is_refused_as_422() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    bytes_ = _docx({"word/vbaProject.bin": b"MACRO"})
    reply = await _upload(chat, chat_id, "macros.docx", bytes_, DOCX_MIME)
    assert reply.status_code == 422
    assert reply.json()["code"] == "macro_enabled"


async def test_an_encrypted_pdf_is_refused_as_422() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    bytes_ = _pdf(b"1 0 obj\n<< /Encrypt 2 0 R >>\nendobj\n")
    reply = await _upload(chat, chat_id, "sealed.pdf", bytes_, PDF_MIME)
    assert reply.status_code == 422
    assert reply.json()["code"] == "pdf_encrypted"


async def test_an_empty_upload_is_refused_as_400() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    reply = await _upload(chat, chat_id, "empty.txt", b"", TXT_MIME)
    assert reply.status_code == 400
    assert reply.json()["code"] == "invalid_request"


async def test_a_missing_filename_is_refused_as_400() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    reply = await _upload(chat, chat_id, "", b"hi", TXT_MIME)
    assert reply.status_code == 400


async def test_an_unknown_chat_id_is_404() -> None:
    chat = await _wire()
    reply = await _upload(chat, str(uuid4()), "a.txt", b"hi", TXT_MIME)
    assert reply.status_code == 404
    assert reply.json()["code"] == "chat_not_found"


async def test_a_malformed_chat_id_is_404() -> None:
    chat = await _wire()
    reply = await _upload(chat, "not-a-uuid", "a.txt", b"hi", TXT_MIME)
    assert reply.status_code == 404


async def test_uploading_when_attachments_are_not_configured_is_503() -> None:
    chat = dataclasses.replace(await services(), attachments=None, objects=None)
    reply = await _upload(chat, str(uuid4()), "a.txt", b"hi", TXT_MIME)
    assert reply.status_code == 503
    assert reply.json()["code"] == "attachments_unavailable"


async def test_listing_returns_attachments_in_order() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    await _upload(chat, chat_id, "first.pdf", _pdf(b"1 0 obj\n<< /A 1 >>\nendobj\n"), PDF_MIME)
    await _upload(chat, chat_id, "second.txt", b"two", TXT_MIME)
    reply = await _list(chat, chat_id)
    assert reply.status_code == 200
    items = reply.json()["items"]
    names = [row["filename"] for row in items]
    assert names == ["first.pdf", "second.txt"]


async def test_listing_another_users_chat_returns_an_empty_set() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    await _upload(chat, chat_id, "a.txt", b"hi", TXT_MIME)
    # List under a different principal: RLS hides the chat and its attachments.
    other = dataclasses.replace(chat)
    other_assistant = dataclasses.replace(
        chat,
        principal=dataclasses.replace(chat.principal, user_id="user-2"),  # type: ignore[arg-type]
    )
    reply = await _list(other_assistant, chat_id)
    assert reply.status_code == 200
    assert reply.json()["items"] == []
    # Sanity: the owner still sees it.
    reply = await _list(other, chat_id)
    assert reply.status_code == 200
    assert len(reply.json()["items"]) == 1


async def test_a_filename_is_masked_at_ingress() -> None:
    chat = await _wire()
    chat_id = await _new_chat(chat)
    # Masking rules recognise phone / Aadhaar; a name with a 10-digit phone should mask it.
    reply = await _upload(chat, chat_id, "call-9876543210.txt", b"hi", TXT_MIME)
    assert reply.status_code == 201
    stored = reply.json()["filename"]
    assert "9876543210" not in stored
