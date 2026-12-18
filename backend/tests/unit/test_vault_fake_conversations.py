"""FakeConversations follows the same rules as the Postgres adapters."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from utinix.contracts.text import MaskedText
from utinix.vault.fakes import FakeConversations
from utinix.vault.ports import (
    AssistantReply,
    ChatCursor,
    ChatRepository,
    ChatSummary,
    MessageRepository,
    Requester,
)


async def test_fake_is_both_ports_and_keeps_chats_private() -> None:
    fake = FakeConversations()
    chats: ChatRepository = fake
    messages: MessageRepository = fake
    alice = Requester(uuid.uuid4(), uuid.uuid4())
    bob = Requester(alice.org_id, uuid.uuid4())
    chat = await chats.create(alice, MaskedText("Leave"))
    ref = await messages.add_reply(alice, chat, AssistantReply("answered", MaskedText("30 days")))
    await messages.rate(alice, ref, "up")
    assert [c.id for c in await chats.recent(alice)] == [chat]
    assert await chats.recent(bob) == []
    assert (await chats.get(alice, chat)) is not None
    assert await chats.get(bob, chat) is None
    assert await messages.history(bob, chat) == []
    assert await messages.count(alice, chat) == 1  # the one reply stored above
    assert await messages.count(bob, chat) == 0  # someone else's chat counts as nothing
    with pytest.raises(LookupError):
        await messages.add_user_message(bob, chat, MaskedText("hi"))
    with pytest.raises(TypeError, match="MaskedText"):
        await messages.add_user_message(alice, chat, "raw")  # type: ignore[arg-type] - the guard under test


async def test_recent_pages_by_keyset_without_skipping_or_repeating() -> None:
    """#240: `after` continues the same (pinned, updated_at, id) order the list uses."""
    fake = FakeConversations()
    alice = Requester(uuid.uuid4(), uuid.uuid4())
    base = datetime(2026, 1, 1, tzinfo=UTC)
    ids: list[uuid.UUID] = []
    for day in range(5):  # created oldest first, so recents are the reverse
        chat_id = await fake.create(alice, MaskedText(f"chat {day}"))
        fake.chats[chat_id].updated_at = base + timedelta(days=day)
        ids.append(chat_id)
    newest_first = list(reversed(ids))

    first = await fake.recent(alice, limit=2)
    assert [c.id for c in first] == newest_first[:2]
    second = await fake.recent(alice, limit=2, after=_cursor_of(first[-1]))
    assert [c.id for c in second] == newest_first[2:4]
    third = await fake.recent(alice, limit=2, after=_cursor_of(second[-1]))
    assert [c.id for c in third] == newest_first[4:]
    assert await fake.recent(alice, limit=2, after=_cursor_of(third[-1])) == []

    # Pinned chats sort first, and the keyset respects that too: the pinned chat leaves the
    # unpinned run, so the page after it starts below the newest unpinned chat.
    await fake.pin(alice, ids[0], True)
    pinned_first = await fake.recent(alice, limit=2)
    assert [c.id for c in pinned_first] == [ids[0], newest_first[0]]
    rest = await fake.recent(alice, limit=5, after=_cursor_of(pinned_first[-1]))
    assert [c.id for c in rest] == [ids[3], ids[2], ids[1]]


def _cursor_of(summary_chat: ChatSummary) -> ChatCursor:
    return ChatCursor(
        pinned=summary_chat.pinned,
        updated_at=summary_chat.updated_at,
        id=summary_chat.id,
    )
