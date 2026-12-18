"""GET /admin/v1/me: who is signed in to the console, and which pages they may open (AD-SH-01).

The console shell shows this person and builds its menu from `pages`, so nothing in the
console hard-codes a user (I-2, issue 54). `PAGES` names each console route that runs on this
API and the roles its endpoints check; the endpoints check them again, so this list only decides
what the menu shows. The response carries the person's own name back to them and is never
logged or cached (I-1).
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Final, Literal, cast

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict

from utinix.api import ingestion
from utinix.api.admin import DECISION_READERS, GROUP_READERS, KNOWLEDGE_READERS, REQUEST_READERS
from utinix.api.auth import authenticate, forbidden
from utinix.api.problems import problem_response
from utinix.keystone import CONSOLE, Permission, Principal

Rule = Callable[[Principal], bool]
Level = Literal["pwd", "mfa", "phr"]


def _roles(*roles: str) -> Rule:
    return lambda who: Permission.VIEW_DASHBOARDS in who.permissions and who.has_any_role(*roles)


def _permission(permission: Permission) -> Rule:
    return lambda who: permission in who.permissions


# Console route (as in web/admin/src/pages/routes.ts) -> who may open it. Same roles as the routes.
PAGES: Final[dict[str, Rule]] = {
    "/knowledge/collections": _roles(*KNOWLEDGE_READERS),
    "/collection/:id/documents": _roles(*KNOWLEDGE_READERS),
    "/knowledge/ingestions": lambda who: who.has_any_role(*ingestion.WRITERS),
    "/knowledge/quarantine": lambda who: who.has_any_role(*ingestion.READERS),
    "/access/groups": _roles(*GROUP_READERS),
    "/gateway/requests": _roles(*REQUEST_READERS),
    "/guardrails/decisions": _roles(*DECISION_READERS),
    "/monitoring/audit": _permission(Permission.VIEW_AUDIT_LOG),
    "/monitoring/health": _permission(Permission.VIEW_DASHBOARDS),
    "/models/catalog": _permission(Permission.VIEW_DASHBOARDS),
    "/gateway/routing": _permission(Permission.VIEW_DASHBOARDS),
}


class ConsoleMe(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    department: str | None = None
    roles: list[str]
    withheld_roles: list[str]
    permissions: list[Permission]
    level: Level
    pages: list[str]


def console_me(who: Principal) -> ConsoleMe:
    return ConsoleMe(
        name=who.display_name or "Signed in",
        department=who.department,
        roles=sorted(who.roles),
        withheld_roles=sorted(who.withheld_roles),
        permissions=sorted(who.permissions),
        level=cast("Level", who.level.acr),
        pages=[page for page, allowed in PAGES.items() if allowed(who)],
    )


router = APIRouter()


@router.get("/admin/v1/me", operation_id="getConsoleMe", response_model=ConsoleMe)
async def get_console_me(request: Request) -> JSONResponse:
    who = await authenticate(request)
    if isinstance(who, JSONResponse):
        return who
    if getattr(request.app.state, "keystone", None) is not None and who.app != CONSOLE:
        return problem_response(
            status_code=403,
            title="Sign in to the admin console",
            code="console_sign_in_required",
            detail="Admin work needs a console sign-in: /auth/login?app=console.",
        )
    if not who.permissions:
        return forbidden("This account holds no admin role.")
    return JSONResponse(
        console_me(who).model_dump(mode="json"), headers={"Cache-Control": "no-store"}
    )
