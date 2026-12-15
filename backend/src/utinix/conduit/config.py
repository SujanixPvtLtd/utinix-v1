"""Gateway configuration, validated at construction so a bad deploy fails at startup.

Owner: Conduit (Dasharatha).
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Literal

from utinix.conduit.ports import GENERAL_ROUTE, Route
from utinix.cortex.ports import ChatAlias

HMAC_KEY_ENV = "UTINIX_CONDUIT_HMAC_KEY"
MIN_HMAC_KEY_BYTES = 32
RETENTION_DAYS: Literal[180] = 180

# Mirrors ``aliases.*.max_tokens`` in deploy/cortex/catalogue.yaml; a unit test fails on drift.
CATALOGUE_MAX_TOKENS: Mapping[ChatAlias, int] = {
    ChatAlias.REASON: 1024,
    ChatAlias.DRAFT: 8192,
    ChatAlias.SWIFT: 256,
}


def _general_route() -> Route:
    return Route(GENERAL_ROUTE, frozenset(ChatAlias))


@dataclass(frozen=True, slots=True)
class GatewayConfig:
    """Everything the gateway needs that is not a policy value.

    ``sovereign_mode`` and ``retention_days`` are locked for P0 (AD-GW-11): the types admit one
    value and construction rejects any other, so they cannot be switched off by config.
    """

    hmac_key: bytes = field(repr=False)
    route: Route = field(default_factory=_general_route)  # AD-GW-02: one route in P0
    max_output_tokens: Mapping[ChatAlias, int] = field(
        default_factory=lambda: dict(CATALOGUE_MAX_TOKENS)
    )
    max_concurrent_generations: int = 32
    overload_retry_after_s: int = 2
    max_messages: int = 64
    max_input_chars: int = 200_000
    generation_timeout_s: float = 330.0  # backstop above Cortex's longest deadline (draft, 300 s)
    policy_cache_ttl_s: float = 30.0
    policy_timeout_s: float = 2.0
    request_log_timeout_s: float = 5.0
    circuit_failure_threshold: int = 5
    circuit_cooldown_s: float = 30.0
    sovereign_mode: Literal[True] = True
    retention_days: Literal[180] = RETENTION_DAYS

    def __post_init__(self) -> None:
        if len(self.hmac_key) < MIN_HMAC_KEY_BYTES:
            raise ValueError(f"hmac_key must be at least {MIN_HMAC_KEY_BYTES} bytes")
        if self.sovereign_mode is not True:
            raise ValueError("sovereign mode is locked on (AD-GW-11)")
        if self.retention_days != RETENTION_DAYS:
            raise ValueError(f"request-log retention is fixed at {RETENTION_DAYS} days (AD-GW-11)")
        if not self.route.aliases:
            raise ValueError("the route must allow at least one alias")
        if not self.route.aliases <= self.max_output_tokens.keys():
            raise ValueError("every routed alias needs a max_output_tokens entry")
        if any(v <= 0 for v in self.max_output_tokens.values()):
            raise ValueError("max_output_tokens values must be positive")
        positive = (
            self.max_concurrent_generations,
            self.overload_retry_after_s,
            self.max_messages,
            self.max_input_chars,
            self.generation_timeout_s,
            self.policy_cache_ttl_s,
            self.policy_timeout_s,
            self.request_log_timeout_s,
            self.circuit_failure_threshold,
            self.circuit_cooldown_s,
        )
        if any(v <= 0 for v in positive):
            raise ValueError("limits, timeouts and thresholds must be positive")

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> GatewayConfig:
        """Read the HMAC key (hex) from ``UTINIX_CONDUIT_HMAC_KEY``; refuse to start without it."""
        raw = env.get(HMAC_KEY_ENV, "")
        try:
            key = bytes.fromhex(raw)
        except ValueError as exc:
            raise ValueError(f"{HMAC_KEY_ENV} must be hex") from exc
        return cls(hmac_key=key)
