"""Atomic token bucket for per-user / per-alias quota enforcement.

Fixed-window bucket with async lock so concurrent requests cannot double-spend.
Production semantics (real token-bucket algorithm, Redis/backend store) replace
this stub before P1.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import UTC, datetime

from utinix.conduit.ports import GatewayRequest, TokenBudget


@dataclass
class TokenBucket:
    """In-memory token bucket (dev/tests only; production uses persistent store).

    Capacity and refill are per (user_id, alias). All mutating operations are
    guarded by an internal lock: token-bucket updates are atomic.
    """

    capacity_per_window: int = 100
    window_s: float = 60.0
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock, repr=False)
    _buckets: dict[str, tuple[int, float]] = field(default_factory=dict, repr=False)

    async def reserve(self, request: GatewayRequest) -> TokenBudget:
        """Reserve tokens atomically. Returns allowed=False with retry_after_s
        when the user is over quota. Fail-closed on internal error."""
        async with self._lock:
            now = datetime.now(tz=UTC).timestamp()
            key = f"{request.principal.id}:{request.alias}"
            tokens, reset_at = self._buckets.get(key, (0, now))

            # Roll over the window.
            if now - reset_at >= self.window_s:
                tokens = 0
                reset_at = now

            reserved = 10  # one request unit in the dev fake
            if tokens + reserved > self.capacity_per_window:
                retry_after_s = max(0.0, self.window_s - (now - reset_at))
                return TokenBudget(
                    allowed=False,
                    reserved_tokens=0,
                    remaining_tokens=0,
                    retry_after_s=retry_after_s,
                )

            self._buckets[key] = (tokens + reserved, reset_at)
            return TokenBudget(
                allowed=True,
                reserved_tokens=reserved,
                remaining_tokens=self.capacity_per_window - (tokens + reserved),
            )

    async def reconcile(
        self,
        user_id: str,
        alias: str,
        reserved: int,
        cancelled: bool = False,
    ) -> None:
        """Refund unused reserved tokens after a terminal path.

        Called on success/failure/timeout/cancel so permits never leak.
        """
        async with self._lock:
            key = f"{user_id}:{alias}"
            tokens, reset_at = self._buckets.get(key, (0, datetime.now(tz=UTC).timestamp()))
            # On cancel, refund the full reserved amount. On completion, the
            # reserved tokens are already consumed; this is a no-op refund of
            # anything left over (kept simple for the dev fake).
            if cancelled:
                self._buckets[key] = (max(0, tokens - reserved), reset_at)

    async def remaining(self, user_id: str, alias: str) -> int:
        """Remaining tokens in the current window (for debugging / admin)."""
        async with self._lock:
            now = datetime.now(tz=UTC).timestamp()
            key = f"{user_id}:{alias}"
            tokens, reset_at = self._buckets.get(key, (0, now))
            if now - reset_at >= self.window_s:
                return self.capacity_per_window
            return max(0, self.capacity_per_window - tokens)


__all__ = ["TokenBucket"]
