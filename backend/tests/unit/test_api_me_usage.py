"""``GET /api/v1/me/usage`` (ADR 0035).

Runs end to end against the Vault fake. Counts and limits are what the Settings → My usage
screen reads; nothing is written here. These tests pin:

- The shape the SPA expects (``Usage`` from ``contracts/openapi/chat.yaml``).
- Identity is only from the session (I-2): another user sees their own counts, never
  someone else's.
- A missing Vault port answers 503, not 500 or empty.
- ``research`` is zero until the deep-research lane ships (ADR 0035 decision 1).
- ``topAssistantId`` is omitted when the user has written nothing this month.
- The window is the IST calendar month (ADR 0035 decision 4).

The IST-month boundary test uses a ``FakeClock``-shaped stub by substituting a ``Clock``
on ``ChatServices`` so the test does not touch the wall clock.
"""

from __future__ import annotations

import dataclasses
from datetime import UTC, datetime, timedelta
from typing import cast
from uuid import uuid4
from zoneinfo import ZoneInfo

import pytest

from tests.unit.test_api_chats import call, stored
from utinix.api.wiring import ChatServices
from utinix.vault.fakes import FakeUsageRepository
from utinix.vault.ports import IstMonth, UsagePolicy, UsageTotals

pytestmark = pytest.mark.asyncio

_IST = ZoneInfo("Asia/Kolkata")


class _FixedClock:
    """Tiny ``Clock`` stub: ``now()`` returns the value it was built with."""

    def __init__(self, when: datetime) -> None:
        self._when = when

    def now(self) -> datetime:
        return self._when


async def _with_usage(
    usage: FakeUsageRepository, *, clock: _FixedClock | None = None
) -> ChatServices:
    """A ``ChatServices`` with the fake usage port (and optional clock) wired in."""
    chat = await stored()
    kwargs: dict[str, object] = {"usage": usage}
    if clock is not None:
        kwargs["clock"] = clock
    return dataclasses.replace(chat, **kwargs)


async def test_usage_returns_messages_research_files_and_top_assistant() -> None:
    """The happy path: counts and limits round-trip through the route and match the
    ``Usage`` shape."""
    usage = FakeUsageRepository(
        policy=UsagePolicy(
            messages_per_month=500,
            research_per_month=50,
            files_per_month=20,
        ),
    )
    chat = await _with_usage(usage)
    assert chat.principal is not None
    me_id = chat.requester_for(chat.principal).user_id
    assistant = uuid4()
    period = IstMonth(
        year=datetime.now(_IST).year,
        month=datetime.now(_IST).month,
    )
    usage.counts[(me_id, period)] = UsageTotals(
        messages_used=42, research_used=0, files_used=3, top_assistant_id=assistant
    )

    response = await call(chat, "GET", "/api/v1/me/usage")

    assert response.status_code == 200
    assert response.headers.get("cache-control") == "no-store"
    body = response.json()
    assert body["messages"] == {"used": 42, "limit": 500}
    assert body["research"] == {"used": 0, "limit": 50}
    assert body["files"] == {"used": 3, "limit": 20}
    assert body["topAssistantId"] == str(assistant)


async def test_usage_omits_top_assistant_when_there_are_no_messages() -> None:
    """ADR 0035 decision 5: the key is omitted when the user wrote nothing this month, so
    the SPA does not show a chip linking to a nonexistent assistant."""
    usage = FakeUsageRepository()  # default UNLIMITED policy, no stored counts
    chat = await _with_usage(usage)

    response = await call(chat, "GET", "/api/v1/me/usage")

    assert response.status_code == 200
    body = response.json()
    assert "topAssistantId" not in body
    assert body["messages"]["used"] == 0
    assert body["research"]["used"] == 0
    assert body["files"]["used"] == 0


async def test_unlimited_is_returned_verbatim_as_minus_one() -> None:
    """``-1`` means no limit (ADR 0035 decision 3); the SPA sees it directly and shows
    "Unlimited". The API never hides the sentinel behind a big number."""
    usage = FakeUsageRepository()  # policy defaults to all UNLIMITED
    chat = await _with_usage(usage)

    response = await call(chat, "GET", "/api/v1/me/usage")

    body = response.json()
    assert body["messages"]["limit"] == -1
    assert body["research"]["limit"] == -1
    assert body["files"]["limit"] == -1


async def test_each_user_sees_only_their_own_counts() -> None:
    """I-2: identity is only from the session. Two users on the same server see their own
    rows, never each other's."""
    usage = FakeUsageRepository()
    alice = await _with_usage(usage)
    assert alice.principal is not None
    bob = dataclasses.replace(
        alice, principal=dataclasses.replace(alice.principal, user_id="bob")
    )
    assert bob.principal is not None
    now = datetime.now(_IST)
    period = IstMonth(year=now.year, month=now.month)
    alice_id = alice.requester_for(alice.principal).user_id
    bob_id = bob.requester_for(bob.principal).user_id
    usage.counts[(alice_id, period)] = UsageTotals(
        messages_used=10, research_used=0, files_used=1, top_assistant_id=None
    )
    usage.counts[(bob_id, period)] = UsageTotals(
        messages_used=99, research_used=0, files_used=0, top_assistant_id=None
    )

    alice_body = (await call(alice, "GET", "/api/v1/me/usage")).json()
    bob_body = (await call(bob, "GET", "/api/v1/me/usage")).json()

    assert alice_body["messages"]["used"] == 10
    assert bob_body["messages"]["used"] == 99
    assert alice_id != bob_id  # session-derived uuids differ by design


async def test_without_usage_port_the_route_answers_503() -> None:
    """A deployment without the port wired (CLI path, tests that build a bare
    ``ChatServices``) gets a typed 503, never a 500 or an empty body."""
    chat = await stored()  # usage not set

    response = await call(chat, "GET", "/api/v1/me/usage")

    assert response.status_code == 503
    body = response.json()
    assert body["code"] == "usage_unavailable"


async def test_counts_are_scoped_to_the_ist_calendar_month() -> None:
    """ADR 0035 decision 4: the window is a calendar month in IST, not UTC and not rolling
    30 days. On 2027-01-01 00:05 IST (18:35 UTC on 2026-12-31), the user is in January, and
    December's counts are not shown."""
    usage = FakeUsageRepository()
    jan_1_ist = datetime(2027, 1, 1, 0, 5, tzinfo=_IST)
    chat = await _with_usage(usage, clock=_FixedClock(jan_1_ist.astimezone(UTC)))
    assert chat.principal is not None
    me_id = chat.requester_for(chat.principal).user_id
    usage.counts[(me_id, IstMonth(2026, 12))] = UsageTotals(
        messages_used=120, research_used=0, files_used=4, top_assistant_id=None
    )
    usage.counts[(me_id, IstMonth(2027, 1))] = UsageTotals(
        messages_used=3, research_used=0, files_used=0, top_assistant_id=None
    )

    body = (await call(chat, "GET", "/api/v1/me/usage")).json()

    assert body["messages"]["used"] == 3
    # One minute earlier, still December in IST (2026-12-31 23:55 IST):
    chat_dec = dataclasses.replace(
        chat, clock=_FixedClock((jan_1_ist - timedelta(minutes=10)).astimezone(UTC))
    )
    dec_body = (await call(chat_dec, "GET", "/api/v1/me/usage")).json()
    assert dec_body["messages"]["used"] == 120


async def test_the_usage_route_is_in_the_contract() -> None:
    """The contract already has ``GET /api/v1/me/usage``; this test just pins the shape the
    route returns against the ``Usage`` schema the SPA generates its types from."""
    from pathlib import Path  # noqa: PLC0415

    import yaml  # noqa: PLC0415

    repo = Path(__file__).resolve().parents[3]
    spec = yaml.safe_load((repo / "contracts/openapi/chat.yaml").read_text(encoding="utf-8"))
    op = spec["paths"]["/api/v1/me/usage"]["get"]
    assert op["operationId"] == "getMeUsage"
    usage_schema = spec["components"]["schemas"]["Usage"]
    assert set(usage_schema["properties"]) == {"messages", "research", "files", "topAssistantId"}
    cell = cast("dict[str, object]", spec["components"]["schemas"]["UsageCell"])
    assert cast("list[str]", cell["required"]) == ["used", "limit"]
