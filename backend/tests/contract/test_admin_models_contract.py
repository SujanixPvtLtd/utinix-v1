"""The model register and gateway routes (AD-MD-01, AD-GW-02) against admin.yaml."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path
from typing import Any, cast
from uuid import UUID, uuid4

import httpx
import pytest
import yaml
from pydantic import BaseModel

from utinix.api import admin
from utinix.api.app import create_app
from utinix.keystone import Principal
from utinix.vault.fakes import FakeAdminReads
from utinix.vault.ports import ModelView, RouteView

REPO = Path(__file__).resolve().parents[3]
ADMIN = REPO / "contracts" / "openapi" / "admin.yaml"
ORG = UUID("00000000-0000-7000-8000-000000000001")
T0 = datetime(2026, 12, 18, 9, 0, tzinfo=UTC)
ROUTES = ["/admin/v1/models", "/admin/v1/gateway/routes"]

READS = FakeAdminReads(
    models_=[
        ModelView(id=uuid4(), alias="reason", kind="reason", served_model="reason-v1",
                  status="active", created_at=T0, updated_at=T0, digest="sha256:" + "a" * 64,
                  licence="Apache-2.0"),
        ModelView(id=uuid4(), alias="bge-m3", kind="embed", served_model="bge-m3",
                  status="active", created_at=T0, updated_at=T0),
    ],
    routes_=[RouteView(id=uuid4(), name="general", alias="reason", enabled=True, created_at=T0)],
)  # fmt: skip


def _spec() -> dict[str, Any]:
    return cast("dict[str, Any]", yaml.safe_load(ADMIN.read_text(encoding="utf-8")))


def _app(roles: set[str]) -> httpx.AsyncClient:
    app = create_app(admin_reads_for=lambda _: READS)
    app.state.dev_principal = Principal(
        user_id="u1", org_id=ORG, groups=frozenset({"it"}), roles=frozenset(roles)
    )
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t")


def test_both_routes_are_in_the_contract() -> None:
    paths = _spec()["paths"]
    for route in ROUTES:
        assert route in paths, route


@pytest.mark.parametrize(
    ("schema_name", "model"),
    [
        ("Model", admin.Model),
        ("ModelList", admin.ModelList),
        ("GatewayRoute", admin.GatewayRoute),
        ("GatewayRouteList", admin.GatewayRouteList),
    ],
)
def test_every_model_matches_the_contract_schema(schema_name: str, model: type[BaseModel]) -> None:
    declared = _spec()["components"]["schemas"][schema_name]
    assert set(declared["properties"]) == set(model.model_fields), schema_name
    required = {n for n, f in model.model_fields.items() if f.is_required()}
    assert set(declared.get("required", [])) == required, schema_name


@pytest.mark.parametrize("route", ROUTES)
async def test_a_member_without_an_admin_role_is_refused(route: str) -> None:
    async with _app(set()) as client:
        response = await client.get(route)
    assert response.status_code == 403


@pytest.mark.parametrize("roles", [{"knowledge_owner"}, {"budget_owner"}, {"auditor"}])
async def test_any_admin_role_reads_the_register(roles: set[str]) -> None:
    async with _app(roles) as client:
        models = (await client.get("/admin/v1/models")).json()["items"]
        routes = (await client.get("/admin/v1/gateway/routes")).json()["items"]
    assert [m["alias"] for m in models] == ["bge-m3", "reason"]  # by kind, then alias
    assert models[1]["licence"] == "Apache-2.0"
    assert models[0]["digest"] is None
    assert routes == [
        {"id": str(READS.routes_[0].id), "name": "general", "alias": "reason", "enabled": True,
         "created_at": "2026-12-18T09:00:00Z"}
    ]  # fmt: skip


async def test_limit_is_bounded() -> None:
    async with _app({"auditor"}) as client:
        response = await client.get("/admin/v1/models", params={"limit": 0})
    assert response.status_code == 422
