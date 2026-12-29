"""The caller's own usage for the My usage settings screen (`GET /api/v1/me/usage`).

Contract: ``contracts/openapi/chat.yaml`` (getMeUsage). An information-only screen: the route
counts the questions the caller asked this calendar month, India time, from their own rows in
Vault (RLS, I-5). The caller comes from the session, never from the request (I-2). Nothing is
read but counts, and nothing about the caller is logged (I-1).

Cells the server cannot count yet (research runs, file uploads) are left out rather than sent as
zero, and ``limit`` is left out: there is no monthly question limit yet. The per-minute limit
(POL-GW-01) is the gateway's, not a monthly allowance.
"""

from __future__ import annotations

import logging
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response

from utinix.api.auth import authenticate
from utinix.api.chat import problem
from utinix.api.wiring import ChatServices

router = APIRouter()
_log = logging.getLogger("utinix.api.me_usage")
_LOCAL = ZoneInfo("Asia/Kolkata")  # the utility's month


def month_start(now: datetime) -> datetime:
    """00:00 on the 1st of ``now``'s month, India time."""
    local = now.astimezone(_LOCAL)
    return local.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


@router.get("/api/v1/me/usage", operation_id="getMeUsage")
async def get_me_usage(request: Request) -> Response:
    services: ChatServices | None = getattr(request.app.state, "chat", None)
    if services is None or services.usage is None:
        return problem(503, "usage_unavailable", "Usage is not stored on this server")
    principal = await authenticate(request)  # Keystone's session, or the dev principal (I-2)
    if isinstance(principal, JSONResponse):
        return principal
    since = month_start(services.clock.now())
    used = await services.usage.user_messages_since(services.requester_for(principal), since)
    _log.info("me.usage.read")
    return JSONResponse(
        {"since": since.isoformat(), "messages": {"used": used}},
        headers={"Cache-Control": "no-store"},
    )
