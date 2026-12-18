"""GET /admin/v1/overview (AD-SH-11) against admin.yaml: figures follow the log's roles."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, Literal, cast
from uuid import UUID, uuid4

import httpx
import pytest
import yaml

from utinix.api import admin_overview
from utinix.api.app import create_app
from utinix.keystone import Principal
from utinix.vault.fakes import FakeAdminReads
from utinix.vault.ports import GatewayRequestView, ShieldDecisionView

REPO = Path(__file__).resolve().parents[3]
ADMIN = REPO / "contracts" / "openapi" / "admin.yaml"
ORG = UUID("00000000-0000-7000-8000-000000000001")
NOW = datetime.now(UTC)
TODAY = NOW.astimezone(admin_overview.IST).replace(hour=0, minute=0, second=0, microsecond=0)


def _request(
    at: datetime, outcome: str = "ok", first_token_ms: int | None = 800
) -> GatewayRequestView:
    return GatewayRequestView(
        request_id=uuid4(), started_at=at, route="general", alias="reason", prompt_tokens=10,
        completion_tokens=5, latency_ms=1200, first_token_ms=first_token_ms, outcome=outcome,
    )  # fmt: skip


def _decision(
    stage: Literal["ingress", "post_model"], action: Literal["log", "block"] = "log"
) -> ShieldDecisionView:
    return ShieldDecisionView(
        id=uuid4(), at=TODAY + timedelta(seconds=1), request_id=uuid4(), stage=stage,
        rule="pii.aadhaar", action=action, mode="enforce",
    )  # fmt: skip


READS = FakeAdminReads(
    requests_=[
        _request(TODAY + timedelta(seconds=1)),
        _request(TODAY + timedelta(seconds=2), first_token_ms=2000),
        _request(TODAY + timedelta(seconds=3), outcome="timeout", first_token_ms=None),
        _request(TODAY - timedelta(days=7) + timedelta(seconds=1)),
        _request(TODAY - timedelta(days=3)),
        _request(TODAY - timedelta(days=40)),  # outside every window
    ],
    decisions_=[_decision("ingress"), _decision("post_model"), _decision("ingress", "block")],
    active_staff_=4,
)


def _app(roles: set[str]) -> httpx.AsyncClient:
    app = create_app(admin_reads_for=lambda who: FakeAdminReads(
        roles=who.roles, requests_=READS.requests_, decisions_=READS.decisions_, active_staff_=4,
    ))  # fmt: skip
    app.state.dev_principal = Principal(
        user_id="u1", org_id=ORG, groups=frozenset({"it"}), roles=frozenset(roles)
    )
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t")


def _spec() -> dict[str, Any]:
    return cast("dict[str, Any]", yaml.safe_load(ADMIN.read_text(encoding="utf-8")))


def test_the_route_and_model_are_in_the_contract() -> None:
    spec = _spec()
    assert "/admin/v1/overview" in spec["paths"]
    declared = spec["components"]["schemas"]["Overview"]
    fields = admin_overview.Overview.model_fields
    assert set(declared["properties"]) == set(fields)
    assert set(declared["required"]) == set(fields)  # nullable, but always present


async def test_a_member_without_an_admin_role_is_refused() -> None:
    async with _app(set()) as client:
        assert (await client.get("/admin/v1/overview")).status_code == 403


async def test_an_auditor_sees_every_figure() -> None:
    async with _app({"auditor"}) as client:
        body = (await client.get("/admin/v1/overview")).json()
    assert body["questions_today"] == 3
    assert body["questions_change_pct"] == 200  # 3 against 1 at this time last week
    assert body["answered_today"] == 2
    assert body["first_token_p95_ms"] == 2000
    assert body["active_staff_30d"] == 4
    assert (body["checked_in_today"], body["checked_out_today"], body["blocked_today"]) == (2, 1, 1)
    per_day = body["questions_per_day"]
    assert len(per_day) == 30
    assert per_day[-1] == 3
    assert per_day[-4] == 1  # three days ago
    assert sum(per_day) == 5  # the 40-day-old request is outside


@pytest.mark.parametrize(
    ("roles", "requests", "shield"),
    [
        ({"budget_owner"}, True, False),
        ({"security_admin"}, False, True),
        ({"knowledge_owner"}, False, False),
    ],
)
async def test_a_figure_needs_its_logs_roles(roles: set[str], requests: bool, shield: bool) -> None:
    async with _app(roles) as client:
        body = (await client.get("/admin/v1/overview")).json()
    assert (body["questions_today"] is not None) is requests
    assert (body["questions_per_day"] is not None) is requests
    assert (body["blocked_today"] is not None) is shield


def test_change_is_null_without_a_baseline() -> None:
    assert admin_overview.change_pct(5, 0) is None
    assert admin_overview.change_pct(1, 4) == -75
