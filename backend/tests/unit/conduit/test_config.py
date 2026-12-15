"""Gateway config: locked AD-GW-11 policies, startup validation, no drift from the catalogue."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
import yaml

from utinix.conduit.config import CATALOGUE_MAX_TOKENS, HMAC_KEY_ENV, GatewayConfig
from utinix.conduit.ports import Route
from utinix.cortex.ports import ChatAlias

KEY = b"k" * 32
CATALOGUE = Path(__file__).resolve().parents[4] / "deploy" / "cortex" / "catalogue.yaml"


def test_defaults_are_the_p0_gateway() -> None:
    cfg = GatewayConfig(hmac_key=KEY)

    assert cfg.route == Route("general", frozenset(ChatAlias))
    assert cfg.max_concurrent_generations == 32
    assert cfg.overload_retry_after_s == 2
    assert cfg.sovereign_mode is True
    assert cfg.retention_days == 180


def test_output_caps_match_the_cortex_catalogue() -> None:
    aliases: dict[str, dict[str, Any]] = yaml.safe_load(CATALOGUE.read_text(encoding="utf-8"))[
        "aliases"
    ]

    for alias, cap in CATALOGUE_MAX_TOKENS.items():
        assert aliases[alias.value]["max_tokens"] == cap, alias


def test_hmac_key_never_appears_in_repr() -> None:
    cfg = GatewayConfig(hmac_key=bytes(range(32)))

    assert bytes(range(32)).hex() not in repr(cfg)
    assert "hmac_key" not in repr(cfg)


def test_short_hmac_key_fails_at_startup() -> None:
    with pytest.raises(ValueError, match="at least 32 bytes"):
        GatewayConfig(hmac_key=b"k" * 31)


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("sovereign_mode", False, "sovereign mode is locked on"),
        ("retention_days", 90, "fixed at 180 days"),
    ],
)
def test_ad_gw_11_policies_cannot_be_switched(field: str, value: object, message: str) -> None:
    kwargs: dict[str, Any] = {field: value}
    with pytest.raises(ValueError, match=message):
        GatewayConfig(hmac_key=KEY, **kwargs)


@pytest.mark.parametrize(
    "field",
    [
        "max_concurrent_generations",
        "overload_retry_after_s",
        "max_messages",
        "max_input_chars",
        "generation_timeout_s",
        "policy_cache_ttl_s",
        "policy_timeout_s",
        "request_log_timeout_s",
        "circuit_failure_threshold",
        "circuit_cooldown_s",
    ],
)
@pytest.mark.parametrize("value", [0, -1])
def test_non_positive_limits_are_rejected(field: str, value: int) -> None:
    kwargs: dict[str, Any] = {field: value}
    with pytest.raises(ValueError, match="must be positive"):
        GatewayConfig(hmac_key=KEY, **kwargs)


def test_route_must_allow_an_alias_with_a_known_output_cap() -> None:
    with pytest.raises(ValueError, match="at least one alias"):
        GatewayConfig(hmac_key=KEY, route=Route("general", frozenset()))
    with pytest.raises(ValueError, match="max_output_tokens"):
        GatewayConfig(hmac_key=KEY, max_output_tokens={ChatAlias.REASON: 1024})
    with pytest.raises(ValueError, match="must be positive"):
        GatewayConfig(hmac_key=KEY, max_output_tokens={**CATALOGUE_MAX_TOKENS, ChatAlias.SWIFT: 0})


def test_from_env_reads_a_hex_key() -> None:
    cfg = GatewayConfig.from_env({HMAC_KEY_ENV: "ab" * 32})

    assert cfg.hmac_key == bytes.fromhex("ab" * 32)


@pytest.mark.parametrize("env", [{}, {HMAC_KEY_ENV: ""}, {HMAC_KEY_ENV: "ab" * 16}])
def test_from_env_refuses_a_missing_or_short_key(env: dict[str, str]) -> None:
    with pytest.raises(ValueError, match="at least 32 bytes"):
        GatewayConfig.from_env(env)


def test_from_env_refuses_a_non_hex_key() -> None:
    with pytest.raises(ValueError, match="must be hex"):
        GatewayConfig.from_env({HMAC_KEY_ENV: "not-hex" * 10})
