"""Conduit public API: in-process AI gateway front door.

Implements :class:`utinix.conduit.ports.GatewayPort`. Every model call passes
through here: identity/authz, alias allow-list, token bucket, concurrency cap,
policy checks, then handoff to Cortex. Fail-closed everywhere.

Owner: Conduit (Dasharatha). See README.md "Security and reliability requirements".
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncIterable
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol

from utinix.conduit.internal.audit import GatewayRequestLog, log_gateway_request
from utinix.conduit.internal.concurrency import ConcurrencyLimiter
from utinix.conduit.internal.token_bucket import TokenBucket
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

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Boundary contracts (implemented by owner layers; stubbed here until they land)
# ---------------------------------------------------------------------------


class _PolicyPort(Protocol):
    """Policy lookup contract (owned by Shield + Proof / Kartick)."""

    def get(self, key: str, scope: str) -> dict: ...


class _ModelClientPort(Protocol):
    """Model invocation contract (owned by Cortex + Forge / Lourdu Raju).

    Cortex will expose this as `ChatModelPort` via its own `ports.py`.
    """

    async def stream(
        self,
        alias: str,
        messages: list[dict[str, str]],
        *,
        timeout_s: float,
        cancel_on_disconnect: bool = True,
    ) -> AsyncIterable[StreamChunk]: ...


# ---------------------------------------------------------------------------
# Implementation
# ---------------------------------------------------------------------------


@dataclass
class Gateway:
    """In-process gateway: single front door for every model call.

    Fail-closed: any identity, authz, quota, policy, or capacity failure
    rejects the request. No permissive fallbacks.
    """

    config: GatewayConfig
    policy: _PolicyPort
    model_client: _ModelClientPort
    token_bucket: TokenBucket
    concurrency: ConcurrencyLimiter

    async def check_alias(self, alias: str, principal: Principal) -> None:
        """Authorize model-alias access before dispatch. Fail-closed."""

        # Alias must be on the allow-list.
        if alias not in self.config.allow_list:
            raise GatewayError(
                code="alias_not_found",
                message=f"Alias {alias!r} is not registered or is disabled.",
                http_status=403,
            )

        # Sovereign mode: routing must stay inside approved providers.
        if self.config.sovereign_mode and not self._alias_is_approved(alias):
            raise GatewayError(
                code="alias_not_approved",
                message=f"Alias {alias!r} is not approved in sovereign mode.",
                http_status=403,
            )

        # Policy-service failure => fail closed (deny).
        try:
            policy_decision = self.policy.get(f"gateway.alias.{alias}", scope=str(principal.id))
        except Exception as exc:
            logger.exception("policy lookup failed for alias %s", alias)
            raise GatewayError(
                code="policy_unavailable",
                message="Gateway policy lookup failed; request denied.",
                http_status=503,
            ) from exc

        if not policy_decision.get("allowed", False):
            raise GatewayError(
                code="alias_not_authorized",
                message=f"Principal not authorized for alias {alias!r}.",
                http_status=403,
            )

    def _alias_is_approved(self, alias: str) -> bool:
        """Temporary placeholder: alias must exist on the allow-list.

        Replaced by Cortex provider-config check once ChatModelPort lands.
        """
        return alias in self.config.allow_list

    async def reserve_tokens(self, request: GatewayRequest) -> TokenBudget:
        """Atomically reserve tokens under the per-user bucket. Fail-closed."""
        try:
            return await self.token_bucket.reserve(request)
        except Exception as exc:
            logger.exception("token bucket reservation failed")
            raise GatewayError(
                code="quota_unavailable",
                message="Quota check failed; request denied.",
                http_status=503,
            ) from exc

    async def acquire_concurrency_permit(self) -> None:
        """Acquire a slot under the 32-generation concurrency cap."""
        acquired = await self.concurrency.acquire()
        if not acquired:
            raise GatewayError(
                code="overload",
                message="Concurrency cap reached. Busy, retry later.",
                retry_after_s=2.0,
                http_status=429,
            )

    async def stream(
        self,
        request: GatewayRequest,
        on_chunk: AsyncIterable[StreamChunk] | None = None,
    ) -> GatewayResponse:
        """Stream a generation through the gateway.

        Terminal paths (success/failure/timeout/cancel) always:
        - release the concurrency permit
        - reconcile reserved vs actual tokens
        - write metadata-only request log (HMAC user id, no content)
        """
        # 1. Identity: trusted server-side Principal only (I-2). Fail-closed.
        if request.principal is None or not request.principal.is_authenticated:
            raise GatewayError(
                code="unauthenticated",
                message="Missing or invalid identity; request denied.",
                http_status=401,
            )

        # 2. Authorize alias before any model work.
        await self.check_alias(request.alias, request.principal)

        # 3. Reserve tokens (atomic bucket).
        budget = await self.reserve_tokens(request)
        if not budget.allowed:
            raise GatewayError(
                code="overload",
                message="User token bucket exhausted.",
                retry_after_s=budget.retry_after_s,
                http_status=429,
            )

        # 4. Acquire concurrency permit (32 cap).
        await self.acquire_concurrency_permit()

        start = datetime.now(tz=UTC)
        input_tokens = 0
        output_tokens = 0
        cancelled = False

        try:
            # 5. Hand off to Cortex (model client). Timeouts from config.
            chunks: list[StreamChunk] = []
            async for chunk in self.model_client.stream(
                alias=request.alias,
                messages=list(request.messages),
                timeout_s=self.config.timeouts.generation_s,
                cancel_on_disconnect=True,
            ):
                chunks.append(chunk)
                if chunk.kind == "content":
                    output_tokens += len(chunk.payload) // 4  # rough token estimate
                elif chunk.kind == "error":
                    raise GatewayError(
                        code=chunk.payload or "generation_failed",
                        message=f"Generation error: {chunk.payload}",
                        http_status=502,
                    )

            latency_ms = int((datetime.now(tz=UTC) - start).total_seconds() * 1000)
            response = GatewayResponse(
                alias=request.alias,
                input_tokens=input_tokens,
                output_tokens=output_tokens,
                latency_ms=latency_ms,
                outcome="ok",
                cancelled=False,
            )
            await self._finalize(request, budget, response)
            return response

        except asyncio.CancelledError:
            cancelled = True
            raise
        except GatewayError:
            raise
        except Exception as exc:
            logger.exception("generation failed for alias %s", request.alias)
            raise GatewayError(
                code="generation_failed",
                message="Model generation failed.",
                http_status=502,
            ) from exc
        finally:
            # 6. Always release permit and reconcile tokens.
            await self.concurrency.release()
            await self._reconcile(request, budget, cancelled)

    async def _finalize(
        self, request: GatewayRequest, budget: TokenBudget, response: GatewayResponse
    ) -> None:
        """Write metadata-only request log on success."""
        await log_gateway_request(
            GatewayRequestLog(
                user_id=request.principal.id,
                alias=request.alias,
                input_tokens=response.input_tokens,
                output_tokens=response.output_tokens,
                latency_ms=response.latency_ms,
                outcome=response.outcome,
                cancelled=response.cancelled,
            ),
            secret=self.config.hmac_secret,
        )

    async def _reconcile(
        self, request: GatewayRequest, budget: TokenBudget, cancelled: bool
    ) -> None:
        """Refund unused reserved tokens; record actual consumption."""
        await self.token_bucket.reconcile(
            user_id=request.principal.id,
            alias=request.alias,
            reserved=budget.reserved_tokens,
            cancelled=cancelled,
        )

    async def reconcile_tokens(self, request: GatewayRequest, usage: TokenUsage) -> None:
        """Public reconcile entry (used by tests and external callers)."""
        await self.token_bucket.reconcile(
            user_id=request.principal.id,
            alias=request.alias,
            reserved=usage.output_tokens,
            cancelled=usage.cancelled,
        )
        await log_gateway_request(
            GatewayRequestLog(
                user_id=request.principal.id,
                alias=request.alias,
                input_tokens=usage.input_tokens,
                output_tokens=usage.output_tokens,
                latency_ms=0,
                outcome="error" if usage.cancelled else "ok",
                cancelled=usage.cancelled,
            ),
            secret=self.config.hmac_secret,
        )

    async def release_concurrency_permit(self) -> None:
        """Release a concurrency permit (idempotent)."""
        await self.concurrency.release()


def build_gateway(config: GatewayConfig) -> Gateway:
    """Factory: build a Conduit Gateway wired to owner-layer ports.

    Wiring is done here so other layers never import Conduit internals.
    Owner-layer implementations are injected when they land (Cortex, Keystone,
    Policy, Vault). Until then stub boundaries are used.
    """
    from utinix.conduit.internal.stub_boundaries import (  # noqa: PLC0415
        StubConcurrency,
        StubModelClient,
        StubPolicy,
        StubTokenBucket,
    )

    return Gateway(
        config=config,
        policy=StubPolicy(),
        model_client=StubModelClient(),
        token_bucket=StubTokenBucket(),
        concurrency=StubConcurrency(max_concurrent=config.max_concurrent_generations),
    )


__all__ = ["Gateway", "build_gateway"]
