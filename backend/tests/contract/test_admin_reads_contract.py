"""The admin console's read routes (#135) against contracts/openapi/admin.yaml."""

from __future__ import annotations

from collections.abc import AsyncIterator
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, cast
from uuid import UUID, uuid4

import httpx
import pytest
import pytest_asyncio
import yaml
from pydantic import BaseModel

from utinix.api import admin
from utinix.api.app import create_app
from utinix.keystone import Principal
from utinix.vault.fakes import FakeAdminReads, FakeAuditReads
from utinix.vault.ports import (
    AuditEventView,
    CollectionView,
    DocumentView,
    GatewayRequestView,
    GroupView,
    ShieldDecisionView,
)

REPO = Path(__file__).resolve().parents[3]
ADMIN = REPO / "contracts" / "openapi" / "admin.yaml"
ORG = UUID("00000000-0000-7000-8000-000000000001")
T0 = datetime(2026, 12, 17, 9, 0, tzinfo=UTC)
COLLECTION = uuid4()

ROUTES = [
    "/admin/v1/health",
    "/admin/v1/collections",
    f"/admin/v1/collections/{COLLECTION}/documents",
    "/admin/v1/groups",
    "/admin/v1/gateway/requests",
    "/admin/v1/guardrails/decisions",
    "/admin/v1/audit/events",
]


def _spec() -> dict[str, Any]:
    return cast("dict[str, Any]", yaml.safe_load(ADMIN.read_text(encoding="utf-8")))


BASE = FakeAdminReads(
        collections_=[
            CollectionView(
                id=COLLECTION, name="HR policies", status="active", privacy_class="ORG",
                default_audience=("hr",), document_count=1, created_at=T0,
            )
        ],
        documents_={
            COLLECTION: [
                DocumentView(id=uuid4(), title="Leave rules", created_at=T0, version_no=2,
                             status="effective", effective_from=T0, approved=True)
            ]
        },
        groups_=[GroupView(id=uuid4(), name="hr", source="idp", member_count=2)],
        requests_=[
            GatewayRequestView(
                request_id=uuid4(), started_at=T0 + timedelta(minutes=i), route="general",
                alias="reason", prompt_tokens=10, completion_tokens=5, latency_ms=900,
                outcome="ok",
            )
            for i in range(3)
        ],
        decisions_=[
            ShieldDecisionView(id=uuid4(), at=T0, request_id=uuid4(), stage="ingress",
                               rule="pii.aadhaar", action="mask", mode="enforce", score=0.98)
        ],
)  # fmt: skip


def _reads(roles: frozenset[str]) -> FakeAdminReads:
    return replace(BASE, roles=roles)


AUDIT = FakeAuditReads(
    events_=[
        AuditEventView(id=uuid4(), at=T0, actor_kind="user", actor_hmac="a" * 32,
                       action="chat.answered", object_type="message", outcome="success")
    ]
)  # fmt: skip


def _app(roles: set[str], *, audit: bool = True) -> httpx.AsyncClient:
    app = create_app(
        admin_reads_for=lambda who: _reads(who.roles),
        audit_reads_for=(lambda _: AUDIT) if audit else None,
    )
    app.state.dev_principal = Principal(
        user_id="u1", org_id=ORG, groups=frozenset({"it"}), roles=frozenset(roles)
    )
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


@pytest_asyncio.fixture
async def auditor() -> AsyncIterator[httpx.AsyncClient]:
    async with _app({"auditor"}) as client:
        yield client


def test_every_read_route_is_in_the_contract() -> None:
    paths = _spec()["paths"]
    for route in ROUTES:
        assert route.replace(str(COLLECTION), "{collection_id}") in paths, route


@pytest.mark.parametrize(
    ("schema_name", "model"),
    [
        ("Readiness", admin.Readiness),
        ("Collection", admin.Collection),
        ("CollectionList", admin.CollectionList),
        ("Document", admin.Document),
        ("DocumentList", admin.DocumentList),
        ("Group", admin.Group),
        ("GroupList", admin.GroupList),
        ("GatewayRequest", admin.GatewayRequest),
        ("GatewayRequestPage", admin.GatewayRequestPage),
        ("ShieldDecision", admin.ShieldDecision),
        ("ShieldDecisionPage", admin.ShieldDecisionPage),
        ("AuditEvent", admin.AuditEvent),
        ("AuditEventPage", admin.AuditEventPage),
    ],
)
def test_every_model_matches_the_contract_schema(schema_name: str, model: type[BaseModel]) -> None:
    declared = _spec()["components"]["schemas"][schema_name]
    assert set(declared["properties"]) == set(model.model_fields), schema_name
    required = {n for n, f in model.model_fields.items() if f.is_required()}
    assert set(declared.get("required", [])) == required, schema_name


@pytest.mark.parametrize("route", ROUTES)
async def test_no_caller_means_401(route: str) -> None:
    app = create_app()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as c:
        response = await c.get(route)
    assert response.status_code == 401
    assert response.json()["code"] == "unauthenticated"


@pytest.mark.parametrize("route", ROUTES)
async def test_a_member_without_an_admin_role_is_refused(route: str) -> None:
    async with _app(set()) as client:
        response = await client.get(route)
    assert response.status_code == 403
    assert response.json()["code"] == "forbidden"


@pytest.mark.parametrize(
    ("roles", "route"),
    [
        ({"budget_owner"}, "/admin/v1/collections"),
        ({"knowledge_owner"}, "/admin/v1/gateway/requests"),
        ({"platform_admin"}, "/admin/v1/guardrails/decisions"),
        # Separation of duties: platform admins do not read the audit log.
        ({"platform_admin"}, "/admin/v1/audit/events"),
        ({"knowledge_owner"}, "/admin/v1/groups"),
    ],
)
async def test_roles_follow_the_vault_policies(roles: set[str], route: str) -> None:
    async with _app(roles) as client:
        response = await client.get(route)
    assert response.status_code == 403


async def test_an_auditor_reads_every_log(auditor: httpx.AsyncClient) -> None:
    for route in ROUTES:
        response = await auditor.get(route)
        assert response.status_code == 200, route
    collections = (await auditor.get("/admin/v1/collections")).json()["items"]
    assert collections[0]["name"] == "HR policies"
    assert collections[0]["default_audience"] == ["hr"]


async def test_documents_of_an_unknown_collection_are_404(auditor: httpx.AsyncClient) -> None:
    response = await auditor.get(f"/admin/v1/collections/{uuid4()}/documents")
    assert response.status_code == 404
    assert response.json()["code"] == "collection_not_found"


async def test_the_request_log_pages_with_a_cursor(auditor: httpx.AsyncClient) -> None:
    first = (await auditor.get("/admin/v1/gateway/requests", params={"limit": 2})).json()
    assert len(first["items"]) == 2
    assert first["next_cursor"]
    rest = await auditor.get(
        "/admin/v1/gateway/requests", params={"limit": 2, "cursor": first["next_cursor"]}
    )
    page = rest.json()
    assert len(page["items"]) == 1
    assert page["next_cursor"] is None
    seen = {r["request_id"] for r in first["items"]} | {r["request_id"] for r in page["items"]}
    assert len(seen) == 3
    assert "user_hmac" not in page["items"][0]


@pytest.mark.parametrize("cursor", ["not-a-cursor", "MjAyNi0xMi0xN3x4"])
async def test_a_forged_cursor_is_422(auditor: httpx.AsyncClient, cursor: str) -> None:
    response = await auditor.get("/admin/v1/audit/events", params={"cursor": cursor})
    assert response.status_code == 422
    assert response.json()["code"] == "cursor_invalid"
    assert cursor not in response.text


async def test_without_an_audit_reader_the_audit_log_is_503() -> None:
    async with _app({"auditor"}, audit=False) as client:
        events = await client.get("/admin/v1/audit/events")
        health = (await client.get("/admin/v1/health")).json()
    assert events.status_code == 503
    assert events.json()["code"] == "audit_reader_unavailable"
    assert {"name": "audit_database", "status": "not_configured"} in health["components"]
    assert health["status"] == "ok"
