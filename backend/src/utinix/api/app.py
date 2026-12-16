"""Composition root for the api deployable: wires adapters to ports, holds no logic."""

from __future__ import annotations

from fastapi import APIRouter, FastAPI

from utinix import __version__
from utinix.api.chat import router as chat_router
from utinix.api.wiring import ChatServices
from utinix.pulse import TelemetryMiddleware

health = APIRouter()


@health.get("/api/v1/healthz", operation_id="getHealth")
async def get_health() -> dict[str, str]:
    """Liveness probe. Readiness (model warm-up, DB) arrives with the Bedrock charts."""
    return {"status": "ok", "version": __version__}


@health.get("/admin/v1/healthz", operation_id="getAdminHealth")
async def get_admin_health() -> dict[str, str]:
    """Liveness probe for the admin API surface."""
    return {"status": "ok", "version": __version__}


def create_app(chat: ChatServices | None = None) -> FastAPI:
    app = FastAPI(
        title="Utinix AI",
        version=__version__,
        # contracts/openapi/*.yaml is the source of truth; FastAPI does not publish its own.
        openapi_url=None,
        docs_url=None,
        redoc_url=None,
        # FastAPI >= 0.16x has built-in OpenTelemetry that records raw URLs and duplicates
        # Pulse's request span. Pulse owns telemetry (I-1), so the native layer is off.
        telemetry={
            "tracing": False,
            "metrics": False,
            "logs": False,
            "operation_spans": False,
            "auto_configure": False,
        },
    )
    app.include_router(health)
    app.include_router(chat_router)
    app.state.chat = chat  # None: the chat endpoint answers 503
    app.add_middleware(TelemetryMiddleware)
    return app
