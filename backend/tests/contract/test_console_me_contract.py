"""GET /admin/v1/me against contracts/openapi/admin.yaml (AD-SH-01, I-2)."""

from __future__ import annotations

from pathlib import Path
from typing import Any, cast
from uuid import UUID

import httpx
import pytest
import yaml

from utinix.api import console_me
from utinix.api.app import create_app
from utinix.keystone import Principal

REPO = Path(__file__).resolve().parents[3]
ADMIN = REPO / "contracts" / "openapi" / "admin.yaml"
ORG = UUID("00000000-0000-7000-8000-000000000001")
ROUTES = REPO / "web" / "admin" / "src" / "pages" / "routes.ts"


def _spec() -> dict[str, Any]:
    return cast("dict[str, Any]", yaml.safe_load(ADMIN.read_text(encoding="utf-8")))


async def _get(roles: set[str], **who: Any) -> httpx.Response:
    app = create_app()
    app.state.dev_principal = Principal(
        user_id="u1", org_id=ORG, groups=frozenset({"it"}), roles=frozenset(roles), **who
    )
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as c:
        return await c.get("/admin/v1/me")


def test_the_route_and_model_are_in_the_contract() -> None:
    spec = _spec()
    assert "/admin/v1/me" in spec["paths"]
    declared = spec["components"]["schemas"]["ConsoleMe"]
    fields = console_me.ConsoleMe.model_fields
    assert set(declared["properties"]) == set(fields)
    assert set(declared["required"]) == {n for n, f in fields.items() if f.is_required()}


def test_every_page_is_a_console_route() -> None:
    routes = ROUTES.read_text(encoding="utf-8")
    for page in console_me.PAGES:
        assert f'path: "{page}"' in routes, page


async def test_no_caller_means_401() -> None:
    app = create_app()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as c:
        response = await c.get("/admin/v1/me")
    assert response.status_code == 401


async def test_a_member_without_an_admin_role_is_refused() -> None:
    response = await _get(set())
    assert response.status_code == 403
    assert response.json()["code"] == "forbidden"


async def test_the_identity_comes_from_the_session_and_is_not_cached() -> None:
    response = await _get({"auditor"}, display_name="Asha Rao", department="HR")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    assert body["name"] == "Asha Rao"
    assert body["department"] == "HR"
    assert body["roles"] == ["auditor"]
    assert body["level"] == "pwd"
    assert "user_id" not in body
    assert "u1" not in response.text


@pytest.mark.parametrize(
    ("roles", "shown", "hidden"),
    [
        ({"auditor"}, {"/monitoring/audit", "/guardrails/decisions"}, {"/knowledge/ingestions"}),
        # Separation of duties: platform admins do not read the audit log.
        ({"platform_admin"}, {"/knowledge/ingestions", "/access/groups"}, {"/monitoring/audit"}),
        ({"knowledge_owner"}, {"/knowledge/collections"}, {"/gateway/requests", "/access/groups"}),
        ({"budget_owner"}, {"/gateway/requests"}, {"/knowledge/collections"}),
    ],
)
async def test_pages_follow_the_routes_roles(
    roles: set[str], shown: set[str], hidden: set[str]
) -> None:
    pages = set((await _get(roles)).json()["pages"])
    assert shown <= pages
    assert not hidden & pages


async def test_a_withheld_role_opens_no_page() -> None:
    response = await _get({"auditor"}, withheld_roles=frozenset({"platform_admin"}))
    body = response.json()
    assert body["withheld_roles"] == ["platform_admin"]
    assert "/knowledge/ingestions" not in body["pages"]
