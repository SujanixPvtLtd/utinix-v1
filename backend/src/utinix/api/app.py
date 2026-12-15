"""Composition root for the api deployable: wires adapters to ports, holds no logic."""

from __future__ import annotations

from fastapi import APIRouter, FastAPI

from utinix import __version__
from utinix.pulse import PulseSettings, TelemetryMiddleware, configure

health = APIRouter()


@health.get("/api/v1/healthz", operation_id="getHealth")
async def get_health() -> dict[str, str]:
    """Liveness probe. Readiness (model warm-up, DB) arrives with the Bedrock charts."""
    return {"status": "ok", "version": __version__}


@health.get("/admin/v1/healthz", operation_id="getAdminHealth")
async def get_admin_health() -> dict[str, str]:
    """Liveness probe for the admin API surface."""
    return {"status": "ok", "version": __version__}


def create_app() -> FastAPI:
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
    app.add_middleware(TelemetryMiddleware)
    return app


def main() -> None:
    import uvicorn  # noqa: PLC0415 - only needed when run as a script

    configure(PulseSettings.from_env("utinix-api", __version__))
    # log_config=None keeps Pulse's logging; the access log would print query strings.
    uvicorn.run(create_app(), host="127.0.0.1", port=8000, log_config=None, access_log=False)
