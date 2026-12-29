"""The signed-in chat user's own data: ``/api/v1/me/*`` (ADR 0035, 0036, 0037).

This module holds the routes behind the chat SPA's Settings screens and any other
information-only ``/me`` endpoint. It writes nothing; reads come from Vault under the
caller's ``utinix_api`` role, so RLS fails closed on a wrong principal (I-5). Identity is
the verified session only (I-2): nothing in the request body or query says who the user is.

Owner: Weave (Madhan).
"""

from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response

from utinix.api.auth import authenticate
from utinix.api.chat import problem
from utinix.api.wiring import ChatServices
from utinix.vault.ports import IstMonth, UsageRepository

router = APIRouter()

_IST = ZoneInfo("Asia/Kolkata")  # ADR 0035 decision 4: calendar month in IST.


def _current_ist_month(now: datetime) -> IstMonth:
    """The month we count against, in IST. Any aware ``now`` works; the server passes its
    ``Clock`` result so tests pin the window without touching the wall clock."""
    local = now.astimezone(_IST)
    return IstMonth(year=local.year, month=local.month)


def _services(request: Request) -> ChatServices | None:
    return getattr(request.app.state, "chat", None)


@router.get("/api/v1/me/usage", operation_id="getMeUsage")
async def get_me_usage(request: Request) -> Response:
    """Counts and limits for the current calendar month in IST (ADR 0035).

    - Counts come from Vault under the caller's session (I-2, I-5).
    - Limits come from one policy row; ``-1`` means no limit.
    - ``topAssistantId`` is omitted when the user wrote nothing this month.
    - ``research`` stays at ``0`` until the deep-research lane ships (ADR 0035 decision 1).
    """
    services = _services(request)
    if services is None or services.usage is None:
        return problem(503, "usage_unavailable", "Usage is not stored on this server")
    principal = await authenticate(request)
    if isinstance(principal, JSONResponse):
        return principal
    repo: UsageRepository = services.usage
    who = services.requester_for(principal)
    period = _current_ist_month(services.clock.now())
    totals = await repo.get_usage(who, period)
    policy = await repo.get_policy()
    body: dict[str, object] = {
        "messages": {"used": totals.messages_used, "limit": policy.messages_per_month},
        "research": {"used": totals.research_used, "limit": policy.research_per_month},
        "files": {"used": totals.files_used, "limit": policy.files_per_month},
    }
    if totals.top_assistant_id is not None:
        body["topAssistantId"] = str(totals.top_assistant_id)
    return JSONResponse(body, headers={"Cache-Control": "no-store"})
