"""Composition root for the api deployable: wires adapters to ports, holds no logic."""

from __future__ import annotations

from fastapi import APIRouter, FastAPI

from utinix import __version__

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
    )
    app.include_router(health)
    return app


def main() -> None:
    import uvicorn  # noqa: PLC0415 - only needed when run as a script

    uvicorn.run(create_app(), host="127.0.0.1", port=8000)
