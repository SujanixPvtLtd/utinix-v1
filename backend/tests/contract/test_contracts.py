"""Contracts in /contracts are valid, and the running app honours the paths it implements.

Full request/response checking with Schemathesis arrives with the first real endpoint.
"""

from __future__ import annotations

import itertools
import json
from collections.abc import Sequence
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


def _served_operation_ids() -> set[str]:
    """operationIds the app actually registers, not the ones the document promises."""
    ids: set[str] = set()
    for included in create_app().routes:
        original = getattr(included, "original_router", None)
        routes = cast("Sequence[Any]", getattr(original, "routes", ()))
        for route in routes:
            path = cast("str", getattr(route, "path", ""))
            if path.startswith("/admin/"):
                continue  # admin.yaml owns those operations, not chat.yaml
            operation_id = getattr(route, "operation_id", None)
            if isinstance(operation_id, str):
                ids.add(operation_id)
    return ids


def test_real_operations_match_the_served_app() -> None:
    """#155: every marked P0 operation has a route, and every route is marked."""
    spec = _load_yaml(CONTRACTS / "openapi" / "chat.yaml")
    declared = set(spec["x-p0-real-operations"])
    served = _served_operation_ids()
    assert declared == served, (
        f"contract-only operations: {sorted(declared - served)}; "
        f"unmarked routes: {sorted(served - declared)}"
    )


def test_me_flags_are_typed_in_the_contract() -> None:
    """#155/#127: /me flags have one explicit shape, not additionalProperties: true."""
    spec = _load_yaml(CONTRACTS / "openapi" / "chat.yaml")
    flags = spec["components"]["schemas"]["Me"]["properties"]["flags"]
    expected = {"groups", "roles", "app", "level", "permissions", "withheld_roles"}
    assert flags["additionalProperties"] is False
    assert set(flags["required"]) == expected
    assert set(flags["properties"]) == expected
    assert flags["properties"]["app"]["enum"] == ["workspace", "console"]
    assert flags["properties"]["level"]["enum"] == ["pwd", "mfa", "phr"]


def test_chat_parity_fields_are_typed_in_the_contract() -> None:
    """#240: the fields the chat screens render are declared here, never invented client-side."""
    spec = _load_yaml(CONTRACTS / "openapi" / "chat.yaml")
    schemas = spec["components"]["schemas"]
    assert "messageCount" in schemas["ChatSummary"]["properties"]
    assert {"citations", "thinkingSecs", "styleName"} <= set(schemas["Message"]["properties"])
    assert "kindLabel" in schemas["Source"]["properties"]
    assert "nextCursor" in schemas["ChatPage"]["properties"]


def test_tool_detail_is_declared_in_the_sse_schema() -> None:
    """#240: a tool call may carry one more human line; the event schema allows it."""
    schema = json.loads((CONTRACTS / "sse" / "events.schema.json").read_text(encoding="utf-8"))
    tool = cast("dict[str, Any]", schema["$defs"]["tool.started"])
    assert "detail" in cast("dict[str, Any]", tool["properties"])
    assert "detail" not in cast("list[str]", tool["required"])  # optional, as declared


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
