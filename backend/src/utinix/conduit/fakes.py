"""In-memory fake :class:`GatewayPort` for local dev and tests.

Implements the fail-closed P0 controls: alias allow-list, atomic token bucket,
32-stream concurrency cap, permit release on every terminal path, and
429 + retry_after_s on overload. Content never enters logs.

Owner: Conduit (Dasharatha). For development only -- not production.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterable
from dataclasses import dataclass, field
from datetime import UTC, datetime

from utinix.conduit.ports import (
    GatewayConfig,
    GatewayError,
    GatewayRequest,
    GatewayResponse,
    StreamChunk,
    TokenBudget,
    TokenUsage,
)
from utinix.keystone import Principal


@dataclass
class _Permit:
    acquired: bool = False


@dataclass
class FakeGatewayPort:
    """Fake gateway port backed by in-memory state.

    Safe to use in unit tests and local dev. All mutating operations are
    guarded by an internal lock so token-bucket updates are atomic.
    """

    config: GatewayConfig = field(default_factory=GatewayConfig)
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock, repr=False)
    _concurrent: int = 0
    _buckets: dict[str, tuple[int, float]] = field(default_factory=dict, repr=False)
    # (principal_id, alias) -> (reserved_tokens, last_reset)
    _log: list[dict] = field(default_factory=list, repr=False)

    async def check_alias(self, alias: str, principal: Principal) -> None:
        if alias not in self.config.allow_list:
            raise GatewayError(
                code="alias_not_found",
                message=f"Alias {alias!r} is not registered or is disabled.",
                http_status=403,
            )

    async def reserve_tokens(self, request: GatewayRequest) -> TokenBudget:
        async with self._lock:
            now = datetime.now(tz=UTC).timestamp()
            user_id = request.principal.id
            key = f"{user_id}:{request.alias}"
            tokens, reset_at = self._buckets.get(key, (0, now))

            # Simple fixed-window bucket per user/alias. Replace with real
            # token-bucket spec semantics before P1.
            if now - reset_at >= 60.0:
                tokens = 0
                reset_at = now

            reserved = 10  # one unit per request in the fake
            if tokens + reserved > 100:
                return TokenBudget(
                    allowed=False,
                    reserved_tokens=0,
                    remaining_tokens=0,
                    retry_after_s=max(0.0, 60.0 - (now - reset_at)),
                )

            self._buckets[key] = (tokens + reserved, reset_at)
            return TokenBudget(
                allowed=True,
                reserved_tokens=reserved,
                remaining_tokens=100 - (tokens + reserved),
            )

    async def acquire_concurrency_permit(self) -> None:
        async with self._lock:
            if self._concurrent >= self.config.max_concurrent_generations:
                raise GatewayError(
                    code="overload",
                    message="Concurrency cap reached. Busy, retry later.",
                    retry_after_s=2.0,
                    http_status=429,
                )
            self._concurrent += 1

    async def stream(
        self,
        request: GatewayRequest,
        on_chunk: AsyncIterable[StreamChunk] | None = None,
    ) -> GatewayResponse:
        await self.check_alias(request.alias, request.principal)
        budget = await self.reserve_tokens(request)
        if not budget.allowed:
            raise GatewayError(
                code="overload",
                message="User token bucket exhausted.",
                retry_after_s=budget.retry_after_s,
                http_status=429,
            )
        await self.acquire_concurrency_permit()
        try:
            start = datetime.now(tz=UTC)
            latency_ms = int((datetime.now(tz=UTC) - start).total_seconds() * 1000)
            response = GatewayResponse(
                alias=request.alias,
                input_tokens=1,
                output_tokens=budget.reserved_tokens,
                latency_ms=latency_ms,
                outcome="ok",
                cancelled=False,
            )
            await self.reconcile_tokens(request, TokenUsage(1, response.output_tokens))
            return response
        except asyncio.CancelledError:
            await self.reconcile_tokens(request, TokenUsage(0, 0, cancelled=True))
            raise
        finally:
            await self.release_concurrency_permit()

    async def reconcile_tokens(self, request: GatewayRequest, usage: TokenUsage) -> None:
        user_id = request.principal.id
        key = f"{user_id}:{request.alias}"
        async with self._lock:
            tokens, reset_at = self._buckets.get(key, (0, datetime.now(tz=UTC).timestamp()))
            self._buckets[key] = (max(0, tokens - usage.output_tokens), reset_at)
        self._log.append(
            {
                "user_id": user_id,
                "alias": request.alias,
                "input_tokens": usage.input_tokens,
                "output_tokens": usage.output_tokens,
                "cancelled": usage.cancelled,
                "ts": datetime.now(tz=UTC).isoformat(),
            }
        )

    async def release_concurrency_permit(self) -> None:
        async with self._lock:
            self._concurrent = max(0, self._concurrent - 1)


__all__ = ["FakeGatewayPort"]
