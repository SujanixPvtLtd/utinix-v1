"""I-7: nothing touches OT/SCADA or smart-meter disconnect, and no such tool may exist.

Two guards. Shield refuses any OT, SCADA or supply-switching tool outright, whatever rights or
approval the call carries, so a connector that adds one can never run it. And neither public API
contract offers an operation that reaches OT or switches supply: the only "disconnect" and
"reconnect" operations unlink a connector's OAuth account, and are listed by name below.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, cast

import pytest
import yaml

from utinix.shield.api import Shield, ShieldPorts
from utinix.shield.fakes import FakeClock, FakeDecisionSink
from utinix.shield.ports import CheckContext, Outcome, ToolCall

CONTRACTS = Path(__file__).resolve().parents[3] / "contracts" / "openapi"

OT_TOOLS = [
    "scada.read_feeder",
    "SCADA.Write",
    "ot.read_tag",
    "ot-historian.query",
    "meter.remote_disconnect",
    "meter.disconnect",
    "meter.reconnect",
    "supply.disconnect_consumer",
    "feeder.load_shed",
    "feeder.loadshed",
    "breaker.trip",
    "substation.switching_order",
    "meter.remote_off",
    "meter.remote-cut",
    # Names the rail lets through today (#508). Strict: each starts failing loudly, and must be
    # moved up into the plain list, the moment Shield's FORBIDDEN_TOOLS learns to refuse it.
    *(
        pytest.param(name, marks=pytest.mark.xfail(strict=True, reason="#508"))
        for name in (
            "adms.open_switch",
            "feeder.switch_off",
            "feeder.trip",
            "rtu.write",
            "dms.isolate_section",
        )
    ),
]

# Words that name OT systems or switching supply, in an operationId or a path. Kept in step with
# OT_TOOLS: every tool name above is one of these words (see the test below).
OT_WORDS = re.compile(
    r"scada|adms|\bdms\b|\brtu\b|\bot[_\-.]|historian|breaker|load[_\-]?shed|switching|switch[_\-]?off|remote[_\-]?(off|cut)"
    r"|disconnect|reconnect|\btrip",
    re.IGNORECASE,
)
# Unlinking or relinking a connector's OAuth account touches no supply (ADR 0025).
CONNECTOR_ACCOUNT_OPS = {"disconnectConnector", "reconnectConnector"}


def _name(tool: str | Any) -> str:
    return tool if isinstance(tool, str) else str(tool.values[0])


def test_every_ot_tool_is_an_ot_word() -> None:
    missed = [_name(t) for t in OT_TOOLS if not OT_WORDS.search(_name(t))]
    assert missed == [], f"OT_WORDS does not cover these OT_TOOLS names: {missed}"


@pytest.mark.parametrize("tool", OT_TOOLS)
@pytest.mark.parametrize("writes", [False, True])
async def test_shield_refuses_ot_tools_whatever_the_rights_and_approval(
    tool: str, writes: bool
) -> None:
    call = ToolCall(
        CheckContext("r", "it_desk"),
        tool,
        writes=writes,
        granted_tools=frozenset({tool}),
        approval_id="ar-approved",
        approved_items=1,
    )
    verdict = await Shield(ShieldPorts(FakeDecisionSink(), FakeClock())).check_tool_call(call)
    assert verdict.outcome is Outcome.BLOCK
    assert verdict.results[0].reason == "forbidden_tool"


def _operations(spec: str) -> list[tuple[str, str]]:
    doc = cast("dict[str, Any]", yaml.safe_load((CONTRACTS / spec).read_text(encoding="utf-8")))
    paths = cast("dict[str, dict[str, Any]]", doc["paths"])
    return [
        (path, str(op.get("operationId", "")))
        for path, item in paths.items()
        for method, op in item.items()
        if method in {"get", "put", "post", "patch", "delete"}
    ]


@pytest.mark.parametrize("spec", ["chat.yaml", "admin.yaml"])
def test_no_api_operation_reaches_ot_or_switches_supply(spec: str) -> None:
    operations = _operations(spec)
    assert operations, f"{spec} has no operations; the guard would pass vacuously"
    offending = [
        (path, op_id)
        for path, op_id in operations
        if op_id not in CONNECTOR_ACCOUNT_OPS and OT_WORDS.search(f"{path} {op_id}")
    ]
    assert offending == [], f"I-7: these operations look like OT or supply switching: {offending}"


def test_the_connector_account_exceptions_are_still_connector_operations() -> None:
    by_id = {op_id: path for path, op_id in _operations("chat.yaml")}
    for op_id in CONNECTOR_ACCOUNT_OPS:
        assert by_id[op_id].startswith("/api/v1/connectors/"), op_id
