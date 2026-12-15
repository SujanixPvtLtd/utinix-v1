"""Stub boundary implementations for Conduit until owner layers land.

These are temporary placeholders so the gateway can be instantiated and tested
in isolation. Each stub mirrors the contract its owner layer will implement:

- StubPrincipal -> Keystone (Rajesh)
- StubPolicy -> Shield + Proof / Policy (Kartick)
- StubModelClient -> Cortex + Forge / ChatModelPort (Lourdu Raju)
- StubTokenBucket -> replaced by real persistent bucket before P1
- StubConcurrency -> 32-stream semaphore (P0)
"""

from __future__ import annotations

from collections.abc import AsyncIterable
from dataclasses import dataclass

from utinix.conduit.internal.concurrency import ConcurrencyLimiter
from utinix.conduit.internal.token_bucket import TokenBucket
from utinix.conduit.ports import StreamChunk
from utinix.keystone import Principal


@dataclass
class StubPrincipal(Principal):
    """Temporary Principal stand-in until Keystone provides the real type."""

    id: str = "dev-user"
    is_authenticated: bool = True


@dataclass
class StubPolicy:
    """Temporary policy stub: allows every alias on the allow-list.

    Replaced by Shield/Policy `policy.get("gateway.*", scope)` before P1.
    """

    def get(self, key: str, scope: str) -> dict:
        return {"allowed": True}


@dataclass
class StubModelClient:
    """Temporary model client stub until Cortex `ChatModelPort` lands.

    Returns a single content chunk then completes.
    """

    async def stream(
        self,
        alias: str,
        messages: list[dict[str, str]],
        *,
        timeout_s: float,
        cancel_on_disconnect: bool = True,
    ) -> AsyncIterable[StreamChunk]:
        yield StreamChunk(
            kind="content",
            payload=f"stub completion for {alias}",
            seq=1,
            message_id="stub-msg-1",
        )


@dataclass
class StubTokenBucket(TokenBucket):
    """Temporary in-memory bucket; replaced by persistent store before P1."""


@dataclass
class StubConcurrency(ConcurrencyLimiter):
    """Temporary concurrency limiter (32 cap)."""


__all__ = [
    "StubConcurrency",
    "StubModelClient",
    "StubPolicy",
    "StubPrincipal",
    "StubTokenBucket",
]
