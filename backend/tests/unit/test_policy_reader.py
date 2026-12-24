"""`policy.get("gateway.limits", scope)` (AD-GW-11): the four keys, or an error; never defaults."""

from __future__ import annotations

import inspect

import pytest

from utinix.conduit.internal.limits import parse_limits
from utinix.policy.api import (
    GATEWAY_LIMITS,
    MAX_TOKENS,
    PolicyReader,
    PolicyValueInvalid,
    PolicyValueMissing,
)
from utinix.policy.fakes import FakePolicy
from utinix.policy.ports import PolicyPort, PolicyValueReader

SCOPE = "department:billing"
LIMITS: dict[str, object] = {
    "user_tokens_per_minute": 60_000,
    "user_burst_tokens": 20_000,
    "department_tokens_per_minute": 600_000,
    "department_burst_tokens": 200_000,
}


def policy(value: object, scope: str = SCOPE) -> FakePolicy:
    return FakePolicy({(GATEWAY_LIMITS, scope): value})


async def test_returns_the_four_limits_for_the_scope() -> None:
    reader: PolicyPort = policy(LIMITS)
    assert await reader.get(GATEWAY_LIMITS, SCOPE) == LIMITS


async def test_the_value_passes_conduits_own_validation() -> None:
    limits = parse_limits(await policy(LIMITS).get(GATEWAY_LIMITS, SCOPE))
    assert limits.user.capacity == 20_000
    assert limits.department.refill_per_s == 10_000


async def test_scopes_do_not_share_values() -> None:
    fake = policy(LIMITS, scope="department:unassigned")
    with pytest.raises(PolicyValueMissing):
        await fake.get(GATEWAY_LIMITS, SCOPE)
    assert fake.store.calls == [(GATEWAY_LIMITS, SCOPE)]  # no fallback lookup in Policy


async def test_missing_value_is_an_error_not_a_default() -> None:
    with pytest.raises(PolicyValueMissing):
        await FakePolicy().get(GATEWAY_LIMITS, SCOPE)


async def test_unknown_policy_key_never_reaches_the_store() -> None:
    fake = FakePolicy({("gateway.other", SCOPE): LIMITS})
    with pytest.raises(PolicyValueMissing):
        await fake.get("gateway.other", SCOPE)
    assert fake.store.calls == []


async def test_store_outage_propagates() -> None:
    fake = policy(LIMITS)
    fake.store.broken = True
    with pytest.raises(ConnectionError):
        await fake.get(GATEWAY_LIMITS, SCOPE)


def _without(key: str) -> dict[str, object]:
    return {k: v for k, v in LIMITS.items() if k != key}


@pytest.mark.parametrize(
    "value",
    [
        pytest.param([60_000], id="not-an-object"),
        pytest.param(60_000, id="a-number"),
        pytest.param(_without("user_burst_tokens"), id="missing-key"),
        pytest.param({**LIMITS, "user_token_per_minute": 1}, id="unknown-key"),
        pytest.param({**LIMITS, "user_burst_tokens": "20000"}, id="string"),
        pytest.param({**LIMITS, "user_burst_tokens": 20_000.0}, id="float"),
        pytest.param({**LIMITS, "user_burst_tokens": True}, id="bool"),
        pytest.param({**LIMITS, "user_burst_tokens": 0}, id="zero"),
        pytest.param({**LIMITS, "department_burst_tokens": -5}, id="negative"),
        pytest.param({**LIMITS, "department_burst_tokens": MAX_TOKENS + 1}, id="too-large"),
        pytest.param({**LIMITS, "user_burst_tokens": None}, id="null"),
    ],
)
async def test_malformed_value_is_rejected(value: object) -> None:
    with pytest.raises(PolicyValueInvalid) as caught:
        await policy(value).get(GATEWAY_LIMITS, SCOPE)
    assert "20000" not in str(caught.value)  # names the key, never echoes the value


@pytest.mark.parametrize("port", [PolicyPort, PolicyValueReader, PolicyReader])
def test_no_policy_port_can_write_a_value(port: type) -> None:
    """I-9: only governance.apply_change_request() writes policy_value."""
    methods = {n for n, _ in inspect.getmembers(port, inspect.isfunction) if not n.startswith("_")}
    assert methods <= {"get", "read"}
