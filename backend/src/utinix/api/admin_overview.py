"""GET /admin/v1/overview: the console overview's figures and request path (AD-SH-11).

Counts, one percentile and a count of distinct caller pseudonyms: never text, names or ids (I-1).
Each figure needs the roles of the log it is counted from, the same roles Vault's row-level
security checks: request figures need `platform_admin`, `budget_owner` or `auditor`; Shield
figures need `security_admin` or `auditor`. A figure the caller may not read is null, not zero,
so the page never shows a count that row-level security emptied.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, datetime, timedelta, timezone

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import AwareDatetime, BaseModel, ConfigDict

from utinix.api.admin import DECISION_READERS, REQUEST_READERS, AdminReadsFor
from utinix.api.auth import require_permission
from utinix.keystone import Permission

# P0 serves one utility in India; days on the overview run midnight to midnight IST (no DST).
IST = timezone(timedelta(hours=5, minutes=30), "IST")


class Overview(BaseModel):
    model_config = ConfigDict(extra="forbid")

    as_of: AwareDatetime
    questions_today: int | None
    questions_change_pct: int | None
    answered_today: int | None
    first_token_p95_ms: int | None
    active_staff_30d: int | None
    checked_in_today: int | None
    checked_out_today: int | None
    blocked_today: int | None
    questions_per_day: list[int] | None


def change_pct(now: int, before: int) -> int | None:
    return None if before == 0 else round((now - before) * 100 / before)


def build_router(
    reads_for: AdminReadsFor, clock: Callable[[], datetime] | None = None
) -> APIRouter:
    router = APIRouter()
    now_of = clock or (lambda: datetime.now(UTC))

    @router.get("/admin/v1/overview", operation_id="getOverview", response_model=Overview)
    async def get_overview(request: Request) -> Overview | JSONResponse:
        who = await require_permission(request, Permission.VIEW_DASHBOARDS)
        if isinstance(who, JSONResponse):
            return who
        now = now_of()
        day_start = now.astimezone(IST).replace(hour=0, minute=0, second=0, microsecond=0)
        reads = reads_for(who)
        body = Overview(
            as_of=now,
            questions_today=None,
            questions_change_pct=None,
            answered_today=None,
            first_token_p95_ms=None,
            active_staff_30d=None,
            checked_in_today=None,
            checked_out_today=None,
            blocked_today=None,
            questions_per_day=None,
        )
        if who.has_any_role(*REQUEST_READERS):
            r = await reads.request_stats(day_start, now)
            body.questions_today = r.today
            body.questions_change_pct = change_pct(r.today, r.same_day_last_week)
            body.answered_today = r.answered_today
            body.first_token_p95_ms = r.first_token_p95_ms
            body.active_staff_30d = r.active_staff_30d
            body.questions_per_day = list(r.per_day)
        if who.has_any_role(*DECISION_READERS):
            s = await reads.shield_stats(day_start)
            body.checked_in_today = s.checked_in
            body.checked_out_today = s.checked_out
            body.blocked_today = s.blocked
        return body

    return router
