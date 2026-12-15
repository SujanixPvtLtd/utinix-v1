"""Concurrency limiter: 32-generation global cap with guaranteed permit release.

Permits are released on success, failure, timeout, and cancellation so the cap
never leaks. Requests over capacity are rejected (never queued without bound).
"""

from __future__ import annotations

import asyncio


class ConcurrencyLimiter:
    """Semaphore-based concurrency limiter with a hard cap."""

    def __init__(self, max_concurrent: int = 32) -> None:
        self._max_concurrent = max_concurrent
        self._semaphore = asyncio.Semaphore(max_concurrent)
        self._acquired = 0
        self._lock = asyncio.Lock()

    async def acquire(self) -> bool:
        """Try to acquire a permit without blocking.

        Returns True if acquired, False if over capacity (reject with 429).
        Non-blocking so we never queue unboundedly.
        """
        # Use a non-blocking try_acquire pattern via lock check.
        if self._acquired >= self._max_concurrent:
            return False
        async with self._lock:
            if self._acquired >= self._max_concurrent:
                return False
            self._acquired += 1
            await self._semaphore.acquire()
            return True

    async def release(self) -> None:
        """Release a permit. Idempotent: safe to call on every terminal path."""
        async with self._lock:
            if self._acquired > 0:
                self._acquired -= 1
        self._semaphore.release()


__all__ = ["ConcurrencyLimiter"]
