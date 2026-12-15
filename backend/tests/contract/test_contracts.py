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
