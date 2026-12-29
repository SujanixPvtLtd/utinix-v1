"""The My usage count against Postgres: each user counts only their own questions (I-5)."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from utinix.contracts.text import MaskedText
from utinix.vault import api as vault
from utinix.vault.ports import AssistantReply, Requester

pytestmark = pytest.mark.integration


def person(org: uuid.UUID | None = None) -> Requester:
    return Requester(org_id=org or uuid.uuid4(), user_id=uuid.uuid4())


async def test_a_user_counts_only_their_own_questions(api_engine: AsyncEngine) -> None:
    chats = vault.create_chat_repository(api_engine)
    messages = vault.create_message_repository(api_engine)
    usage = vault.create_usage_reader(api_engine)
    alice = person()
    bob = person(alice.org_id)  # same organisation, still not counted for Alice
    for who, questions in ((alice, 2), (bob, 1)):
        chat = await chats.create(who, MaskedText("Leave"))
        for _ in range(questions):
            await messages.add_user_message(who, chat, MaskedText("How many leave days?"))
            await messages.add_reply(who, chat, AssistantReply("answered", MaskedText("30 days")))

    an_hour_ago = datetime.now(UTC) - timedelta(hours=1)
    assert await usage.user_messages_since(alice, an_hour_ago) == 2  # replies are not questions
    assert await usage.user_messages_since(bob, an_hour_ago) == 1
    assert await usage.user_messages_since(alice, datetime.now(UTC) + timedelta(hours=1)) == 0


async def test_questions_in_a_deleted_chat_still_count(api_engine: AsyncEngine) -> None:
    chats = vault.create_chat_repository(api_engine)
    messages = vault.create_message_repository(api_engine)
    usage = vault.create_usage_reader(api_engine)
    alice = person()
    chat = await chats.create(alice, MaskedText("Old"))
    await messages.add_user_message(alice, chat, MaskedText("A question"))
    assert await chats.delete(alice, chat)
    assert await usage.user_messages_since(alice, datetime.now(UTC) - timedelta(hours=1)) == 1
