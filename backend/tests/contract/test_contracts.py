"""Contracts in /contracts are valid, and the running app honours the paths it implements.

Full request/response checking with Schemathesis arrives with the first real endpoint.
"""

from __future__ import annotations

import itertools
import json
from pathlib import Path
from typing import Any, cast

import httpx
import pytest
import yaml
from jsonschema import Draft202012Validator
from openapi_spec_validator import validate

from utinix.api.app import create_app

REPO = Path(__file__).resolve().parents[3]
CONTRACTS = REPO / "contracts"
EVALS = REPO / "evals"


def _load_yaml(path: Path) -> dict[str, Any]:
    return cast("dict[str, Any]", yaml.safe_load(path.read_text(encoding="utf-8")))


@pytest.mark.parametrize("name", ["chat.yaml", "admin.yaml"])
def test_openapi_documents_are_valid(name: str) -> None:
    validate(_load_yaml(CONTRACTS / "openapi" / name))


def test_json_schemas_are_valid() -> None:
    schemas = sorted(CONTRACTS.rglob("*.schema.json")) + sorted(EVALS.rglob("*.schema.json"))
    assert schemas, "expected at least the SSE event schema"
    for path in schemas:
        Draft202012Validator.check_schema(json.loads(path.read_text(encoding="utf-8")))


@pytest.mark.parametrize(
    ("name", "path"), [("chat.yaml", "/api/v1/healthz"), ("admin.yaml", "/admin/v1/healthz")]
)
async def test_health_matches_contract(name: str, path: str) -> None:
    spec = _load_yaml(CONTRACTS / "openapi" / name)
    assert path in spec["paths"]

    transport = httpx.ASGITransport(app=create_app())
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get(path)

    assert response.status_code == 200
    body = cast("dict[str, object]", response.json())
    assert set(body) == {"status", "version"}


def test_admin_shared_conventions_present() -> None:
    """The shared admin conventions `/admin/v1` endpoints build on - params, responses, codes."""
    spec = _load_yaml(CONTRACTS / "openapi" / "admin.yaml")
    params = spec["components"]["parameters"]
    responses = spec["components"]["responses"]
    assert set(params) >= {"RequestId", "Limit", "CursorAfter"}
    assert set(responses) >= {"Unauthorized", "Forbidden"}
    problem_code = spec["components"]["schemas"]["Problem"]["properties"]["code"]
    shared_codes = {
        "not_authenticated",
        "not_permitted",
        "not_found",
        "precondition_failed",
        "conflict",
        "invalid_parameter",
        "cursor_malformed",
        "rate_limited",
        "internal_error",
    }
    for code in shared_codes:
        assert code in problem_code["description"], f"shared code {code} absent from Problem.code"


def test_admin_collections_read_shapes() -> None:
    """Collections list + summary match the admin SPA's hand-typed shapes."""
    spec = _load_yaml(CONTRACTS / "openapi" / "admin.yaml")
    paths = spec["paths"]
    assert "/admin/v1/knowledge/collections" in paths
    assert "/admin/v1/knowledge/collections/summary" in paths
    schemas = spec["components"]["schemas"]
    assert schemas["CollectionsSummary"]["required"] == ["stats"]
    row_required = set(schemas["CollectionsRow"]["required"])
    assert row_required == {
        "id",
        "collection",
        "department",
        "owner",
        "docs",
        "source",
        "refresh",
        "status",
        "to",
    }
    list_required = set(schemas["CollectionsList"]["required"])
    assert list_required == {"items", "total"}
    tone_values = set(schemas["Tone"]["enum"])
    assert tone_values == {"ok", "warn", "err", "pri", "sec", "mut"}


def test_admin_access_groups_read_shape() -> None:
    """ACL groups list matches the admin SPA's hand-typed `GroupsRow`."""
    spec = _load_yaml(CONTRACTS / "openapi" / "admin.yaml")
    assert "/admin/v1/access/groups" in spec["paths"]
    schemas = spec["components"]["schemas"]
    row_required = set(schemas["GroupsRow"]["required"])
    assert row_required == {
        "id",
        "group",
        "source",
        "members",
        "scope",
        "assistants",
        "template",
    }
    list_required = set(schemas["GroupsList"]["required"])
    assert list_required == {"items", "total"}


def test_admin_monitoring_audit_read_shape() -> None:
    """Monitoring audit log matches the admin SPA's hand-typed `AuditRow`."""
    spec = _load_yaml(CONTRACTS / "openapi" / "admin.yaml")
    assert "/admin/v1/monitoring/audit" in spec["paths"]
    schemas = spec["components"]["schemas"]
    row_required = set(schemas["AuditRow"]["required"])
    assert row_required == {"id", "time", "actor", "event", "target", "ip"}
    list_required = set(schemas["AuditList"]["required"])
    assert list_required == {"items", "total"}


def test_admin_guardrail_decisions_read_shape() -> None:
    """Guardrail decisions log matches the admin SPA's hand-typed `DecisionsRow`."""
    spec = _load_yaml(CONTRACTS / "openapi" / "admin.yaml")
    assert "/admin/v1/guardrails/decisions" in spec["paths"]
    schemas = spec["components"]["schemas"]
    row_required = set(schemas["DecisionsRow"]["required"])
    assert row_required == {
        "id",
        "time",
        "request",
        "assistant",
        "asked",
        "check",
        "decision",
        "reason",
    }
    list_required = set(schemas["DecisionsList"]["required"])
    assert list_required == {"items", "total"}


def test_admin_gateway_requests_read_shape() -> None:
    """Gateway request log matches the admin SPA's hand-typed `RequestsRow`."""
    spec = _load_yaml(CONTRACTS / "openapi" / "admin.yaml")
    assert "/admin/v1/gateway/requests" in spec["paths"]
    schemas = spec["components"]["schemas"]
    row_required = set(schemas["RequestsRow"]["required"])
    assert row_required == {
        "id",
        "time",
        "request",
        "app",
        "dept",
        "routeModel",
        "tokens",
        "latency",
        "status",
        "cost",
    }
    list_required = set(schemas["RequestsList"]["required"])
    assert list_required == {"items", "total"}


def test_admin_documents_read_shape() -> None:
    """Documents view + rows match the admin SPA's hand-typed shapes."""
    spec = _load_yaml(CONTRACTS / "openapi" / "admin.yaml")
    paths = spec["paths"]
    assert "/admin/v1/collections/{collectionId}/documents" in paths
    assert "/admin/v1/collections/{collectionId}/documents/documents" in paths
    assert "CollectionId" in spec["components"]["parameters"]
    schemas = spec["components"]["schemas"]
    assert schemas["DocumentsRow"]["required"] == ["id"]
    row_props = set(schemas["DocumentsRow"]["properties"])
    assert row_props == {
        "id",
        "document",
        "documentNote",
        "documentStatus",
        "whereCame",
        "version",
        "effective",
        "pages",
        "readQuality",
        "readQualityPct",
        "status",
    }
    pct = schemas["DocumentsRow"]["properties"]["readQualityPct"]
    assert pct["minimum"] == 0
    assert pct["maximum"] == 100
    list_required = set(schemas["DocumentsList"]["required"])
    assert list_required == {"items", "total"}
    view_props = set(schemas["DocumentsView"]["properties"])
    assert view_props == {"title", "subtitle", "settings"}


def test_gates_only_ratchet_upward() -> None:
    """A later phase may never loosen an earlier phase's gate (plan: no phase regresses a gate)."""
    phases = _load_yaml(EVALS / "gates.yaml")["phases"]
    order = ["P0", "P1", "P2"]
    for earlier, later in itertools.pairwise(order):
        for metric, value in phases[earlier].items():
            new = phases[later].get(metric)
            if not isinstance(value, float | int) or not isinstance(new, float | int):
                continue
            if metric.endswith("_max"):
                assert new <= value, f"{later}.{metric} loosens {earlier}"
            else:
                assert new >= value, f"{later}.{metric} loosens {earlier}"
