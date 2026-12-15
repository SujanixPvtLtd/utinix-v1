"""Metadata-only gateway request logging (I-1 / no content).

Writes request metadata with an HMAC-pseudonymized user id. Never logs
prompts, completions, attachments, credentials, or authorization headers.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
from dataclasses import dataclass
from datetime import UTC, datetime

logger = logging.getLogger(__name__)

# In-memory audit store for dev/tests. Production writes via Vault
# `GatewayRequestRepository` (metadata only, HMAC user id).
_audit_log: list[dict] = []


def _pseudonymize_user_id(user_id: str, secret: str) -> str:
    """HMAC-pseudonymize a user id (not name/email/token/raw id)."""
    return hmac.new(secret.encode("utf-8"), user_id.encode("utf-8"), hashlib.sha256).hexdigest()


@dataclass(frozen=True)
class GatewayRequestLog:
    """Immutable request-log input: metadata only (raw user_id, HMAC'd on write)."""

    user_id: str
    alias: str
    input_tokens: int
    output_tokens: int
    latency_ms: int
    outcome: str
    cancelled: bool


def log_gateway_request(record: GatewayRequestLog, *, secret: str) -> None:
    """Write a metadata-only request log entry.

    The raw user id is never stored; only its HMAC pseudonym is written.
    `secret` is required (no default) so callers must supply a rotated value.
    """
    entry = {
        "user_id_hmac": _pseudonymize_user_id(record.user_id, secret),
        "alias": record.alias,
        "input_tokens": record.input_tokens,
        "output_tokens": record.output_tokens,
        "latency_ms": record.latency_ms,
        "outcome": record.outcome,
        "cancelled": record.cancelled,
        "ts": datetime.now(tz=UTC).isoformat(),
    }
    _audit_log.append(entry)
    logger.info(
        "gateway.request alias=%s outcome=%s cancelled=%s latency_ms=%d",
        entry["alias"],
        entry["outcome"],
        entry["cancelled"],
        entry["latency_ms"],
    )


__all__ = ["GatewayRequestLog", "log_gateway_request"]
