"""The connector tool-call gate: allow / ask / deny, fail-closed (issue #170, ADR 0021).

Exercised against Vault's real `FakeConnectionStore`, so revoke and epoch behaviour match
production.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

import pytest

from utinix.conduit.fakes import FakeToolPolicy
from utinix.conduit.internal.tool_gate import ToolGate
from utinix.conduit.ports import ConnectionInfo, ToolCall, ToolDenyReason, ToolPolicy
from utinix.vault.fakes import FakeConnectionStore
from utinix.vault.ports import Caller as ConnectionCaller
from utinix.vault.ports import OAuthTokens, Secret

ORG = uuid.uuid4()
ADMIN = ConnectionCaller(org_id=ORG, user_id=uuid.uuid4(), roles=frozenset({"platform_admin"}))
USER = ConnectionCaller(org_id=ORG, user_id=uuid.uuid4(), roles=frozenset())


def _tokens() -> OAuthTokens:
    return OAuthTokens(access_token=Secret("at-xyz"))


async def _connected(store: FakeConnectionStore) -> tuple[uuid.UUID, uuid.UUID]:
    """A live connection owned by USER; returns (connector_id, connection_id)."""
    connector = await store.add_connector(ADMIN, "sharepoint", "SharePoint", "oauth_api")
    info = await store.connect(USER, connector, _tokens())
    return connector, info.id


@pytest.fixture
def store() -> FakeConnectionStore:
    return FakeConnectionStore()


@pytest.fixture
def policy() -> FakeToolPolicy:
    return FakeToolPolicy()


def gate(policy: FakeToolPolicy, store: FakeConnectionStore) -> ToolGate:
    return ToolGate(policy, store)


# ------------------------------------------------------------------ allow / ask


async def test_always_on_a_live_connection_allows(
    policy: FakeToolPolicy, store: FakeConnectionStore
) -> None:
    connector, conn = await _connected(store)
    policy.policies[(connector, "search")] = "always"

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "search"))

    assert result.decision == "allow"
    assert result.reason is None
    assert result.epoch == 1
    assert result.allowed


async def test_ask_on_a_live_connection_asks(
    policy: FakeToolPolicy, store: FakeConnectionStore
) -> None:
    connector, conn = await _connected(store)
    policy.policies[(connector, "upload_file")] = "ask"

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "upload_file"))

    assert result.decision == "ask"
    assert not result.allowed
    assert result.epoch == 1


# ------------------------------------------------------------------ policy denials (no lookup)


@pytest.mark.parametrize(
    ("tool_policy", "reason"),
    [("blocked", "blocked"), ("blockedByAdmin", "blocked_by_admin")],
)
async def test_blocked_policies_deny_before_touching_the_connection(
    policy: FakeToolPolicy,
    store: FakeConnectionStore,
    tool_policy: ToolPolicy,
    reason: ToolDenyReason,
) -> None:
    connector, conn = await _connected(store)
    policy.policies[(connector, "send")] = tool_policy

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "send"))

    assert result.decision == "deny"
    assert result.reason == reason


async def test_unknown_policy_fails_closed(
    policy: FakeToolPolicy, store: FakeConnectionStore
) -> None:
    policy.default = None  # the tool has no policy at all
    connector, conn = await _connected(store)

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "search"))

    assert result.decision == "deny"
    assert result.reason == "policy_unavailable"


async def test_policy_store_outage_fails_closed(
    policy: FakeToolPolicy, store: FakeConnectionStore
) -> None:
    policy.broken = True
    connector, conn = await _connected(store)

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "search"))

    assert (result.decision, result.reason) == ("deny", "policy_unavailable")


# ------------------------------------------------------------------ connection state


async def test_missing_connection_is_not_found(
    policy: FakeToolPolicy, store: FakeConnectionStore
) -> None:
    connector = await store.add_connector(ADMIN, "sharepoint", "SharePoint", "oauth_api")

    result = await gate(policy, store).check(USER, ToolCall(connector, uuid.uuid4(), "search"))

    assert (result.decision, result.reason) == ("deny", "not_found")


async def test_connection_invisible_to_another_user_is_not_found(
    policy: FakeToolPolicy, store: FakeConnectionStore
) -> None:
    connector, conn = await _connected(store)
    other = ConnectionCaller(org_id=ORG, user_id=uuid.uuid4(), roles=frozenset())

    result = await gate(policy, store).check(other, ToolCall(connector, conn, "search"))

    assert (result.decision, result.reason) == ("deny", "not_found")


async def test_revoked_connection_denies(
    policy: FakeToolPolicy, store: FakeConnectionStore
) -> None:
    connector, conn = await _connected(store)
    assert await store.revoke(USER, conn)

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "search"))

    assert result.decision == "deny"
    assert result.reason == "revoked"


async def test_non_connected_status_denies(policy: FakeToolPolicy) -> None:
    connector, conn = uuid.uuid4(), uuid.uuid4()

    @dataclass
    class _Expired:
        async def get(self, caller: ConnectionCaller, connection_id: uuid.UUID) -> ConnectionInfo:
            del caller
            return ConnectionInfo(
                id=connection_id,
                connector_id=connector,
                owner_user_id=USER.user_id,
                status="expired",
                token_epoch=2,
                access_expires_at=None,
                scopes=(),
                connected_at=datetime.now(UTC),
            )

    result = await ToolGate(policy, _Expired()).check(USER, ToolCall(connector, conn, "search"))

    assert result.decision == "deny"
    assert result.reason == "not_connected"
    assert result.epoch == 2


# ------------------------------------------------------------------ epoch (revoke-in-flight)


async def test_stale_epoch_denies(policy: FakeToolPolicy, store: FakeConnectionStore) -> None:
    connector, conn = await _connected(store)  # epoch 1
    await store.connect(USER, connector, _tokens())  # reconnect -> epoch 2

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "search", epoch=1))

    assert result.decision == "deny"
    assert result.reason == "epoch_stale"
    assert result.epoch == 2


async def test_matching_epoch_allows(policy: FakeToolPolicy, store: FakeConnectionStore) -> None:
    connector, conn = await _connected(store)  # epoch 1

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "search", epoch=1))

    assert result.decision == "allow"


async def test_no_epoch_given_skips_the_epoch_check(
    policy: FakeToolPolicy, store: FakeConnectionStore
) -> None:
    connector, conn = await _connected(store)
    await store.connect(USER, connector, _tokens())  # epoch 2

    result = await gate(policy, store).check(USER, ToolCall(connector, conn, "search"))

    assert result.decision == "allow"
    assert result.epoch == 2


# ------------------------------------------------------------------ connection-store outage


async def test_connection_store_outage_fails_closed(policy: FakeToolPolicy) -> None:
    @dataclass
    class _Broken:
        async def get(self, caller: ConnectionCaller, connection_id: uuid.UUID) -> ConnectionInfo:
            del caller, connection_id
            raise ConnectionError("connection store down")

    result = await ToolGate(policy, _Broken()).check(
        USER, ToolCall(uuid.uuid4(), uuid.uuid4(), "search")
    )

    assert (result.decision, result.reason) == ("deny", "unavailable")
