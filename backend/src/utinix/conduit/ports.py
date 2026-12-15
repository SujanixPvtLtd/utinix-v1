"""Gateway port specification (Conduit layer).

This is the typed interface every model call passes through. Weave (and other
application layers) call :class:`GatewayPort`; Conduit applies identity, quota,
concurrency and policy checks, resolves an allowed model alias, then hands off
to Cortex via :class:`utinix.cortex.ports.ChatModelPort`.

It is deliberately small: allow-list + quotas + concurrency + audit logging.
No arbitrary provider URLs, no user-controlled model endpoints.

Owner: Conduit (Dasharatha). Reviewed with Weave (Madhan) and Cortex (Lourdu Raju).
See ADR 0012 and README.md "Security and reliability requirements".
"""

from __future__ import annotations

from collections.abc import AsyncIterable, Iterable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Protocol

from utinix.keystone import Principal

# ---------------------------------------------------------------------------
# Request / response model
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class GatewayRequest:
    """A single model-call request arriving at the gateway front door."""

    principal: Principal
    """Authenticated, trusted server-side identity from Keystone. Never from request body/query."""

    alias: str
    """Registered model alias (allow-list only). Unknown/disabled aliases are rejected."""

    messages: Iterable[dict[str, str]]
    """Chat messages (metadata only is logged; content never enters gateway logs)."""

    temperature: float | None = None
    max_tokens: int | None = None
    stream: bool = True
    idempotency_key: str | None = None
    requested_at: datetime = field(default_factory=datetime.utcnow)


@dataclass(frozen=True)
class StreamChunk:
    """One SSE event chunk produced while streaming a generation."""

    kind: str  # "content" | "error" | "done"
    payload: str
    seq: int
    message_id: str
    ts: datetime = field(default_factory=datetime.utcnow)


@dataclass(frozen=True)
class GatewayResponse:
    """Completed (non-streaming) or terminal result of a generation."""

    alias: str
    input_tokens: int
    output_tokens: int
    latency_ms: int
    outcome: str  # "ok" | "refusal" | "error"
    cancelled: bool = False


@dataclass(frozen=True)
class GatewayError:
    """Structured SSE ``error`` event for partial-generation failures.

    Follows the agreed SSE ``error`` contract so clients can distinguish
    transient overload (429 + retry_after_s) from hard failures.
    """

    code: str  # e.g. "overload", "unauthorized", "alias_not_found", "timeout", "generation_failed"
    message: str
    retry_after_s: float | None = None
    http_status: int | None = None


# ---------------------------------------------------------------------------
# Reliability configuration
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class TimeoutConfig:
    """Connection, first-token and generation timeouts (defined in the gateway spec)."""

    connection_s: float = 5.0
    first_token_s: float = 10.0
    generation_s: float = 60.0


@dataclass(frozen=True)
class RetryPolicy:
    """Retry behaviour. Retries must not cause duplicate billing or double token consumption."""

    max_attempts: int = 1
    base_backoff_s: float = 1.0
    max_backoff_s: float = 10.0
    retryable_codes: frozenset[str] = field(
        default_factory=lambda: frozenset({"overload", "timeout"})
    )


@dataclass(frozen=True)
class GatewayConfig:
    """P0 gateway configuration (read-only; admin endpoints cannot change P0 fixed policy)."""

    allow_list: frozenset[str] = field(default_factory=frozenset)
    sovereign_mode: bool = True
    max_concurrent_generations: int = 32
    timeouts: TimeoutConfig = field(default_factory=TimeoutConfig)
    retry: RetryPolicy = field(default_factory=RetryPolicy)
    retention_days: int = 180
    hmac_secret: str = ""


# ---------------------------------------------------------------------------
# Token reservation / reconciliation semantics
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class TokenBudget:
    """Result of a token-bucket check before dispatch."""

    allowed: bool
    reserved_tokens: int
    remaining_tokens: int
    retry_after_s: float | None = None


@dataclass(frozen=True)
class TokenUsage:
    """Actual usage observed after a generation completes (or fails/cancels)."""

    input_tokens: int
    output_tokens: int
    cancelled: bool = False


# ---------------------------------------------------------------------------
# The port
# ---------------------------------------------------------------------------


class GatewayPort(Protocol):
    """In-process AI gateway port: the single front door every model call passes through.

    Implementations must be fail-closed: missing/invalid identity, missing auth
    scope, policy lookup/evaluation failure, unknown alias, or quota exhaustion
    all result in rejection -- never a permissive fallback.
    """

    async def check_alias(self, alias: str, principal: Principal) -> None:
        """Authorize model-alias access before dispatch.

        Raises :class:`GatewayError` (401/403) when the principal is not allowed
        to use the alias. Fail-closed: on policy-service failure, deny.
        """
        ...

    async def reserve_tokens(self, request: GatewayRequest) -> TokenBudget:
        """Atomically reserve tokens under the per-user bucket.

        Token-bucket updates are atomic under concurrent requests. Returns
        ``allowed=False`` with ``retry_after_s`` when the user is over quota.
        Fail-closed: on bucket-store failure, deny (do not grant by default).
        """
        ...

    async def acquire_concurrency_permit(self) -> None:
        """Acquire a slot under the global concurrency cap (32 generations).

        Blocks briefly or raises :class:`GatewayError` (429 + retry_after_s)
        when over capacity. Requests are rejected, never queued without bound.
        """
        ...

    async def stream(
        self,
        request: GatewayRequest,
        on_chunk: AsyncIterable[StreamChunk] | None = None,
    ) -> GatewayResponse:
        """Stream a generation through the gateway.

        Applies identity/authz, quota, concurrency and policy checks; resolves
        the allowed alias; calls Cortex via ``ChatModelPort``; releases the
        concurrency permit on success, failure, timeout and cancellation.

        Client disconnect triggers cancellation propagation where supported.
        Partial generation failures follow the agreed SSE ``error`` contract.
        Retries must not cause duplicate billing or double token consumption.
        """
        ...

    async def reconcile_tokens(self, request: GatewayRequest, usage: TokenUsage) -> None:
        """Reconcile reserved tokens against actual usage.

        Called after every terminal path (success/failure/timeout/cancel).
        Refunds unused reserved tokens; records actual consumption for the
        request log (metadata only, HMAC-pseudonymized user id).
        """
        ...

    async def release_concurrency_permit(self) -> None:
        """Release a concurrency permit.

        Must be called on every terminal path (success/failure/timeout/cancel)
        so the 32-stream cap never leaks permits.
        """
        ...


__all__ = [
    "GatewayConfig",
    "GatewayError",
    "GatewayPort",
    "GatewayRequest",
    "GatewayResponse",
    "RetryPolicy",
    "StreamChunk",
    "TimeoutConfig",
    "TokenBudget",
    "TokenUsage",
]
