"""Resource lifespan: engines and OIDC clients are closed on shutdown (#98).

Before this fix the API process opened one ``AsyncEngine`` per ``*_from_env`` helper and an
``HttpOidcClient`` for Keystone, and nothing closed them: a restart leaked the connection pool
and the HTTP client. The entry point now registers every engine and OIDC client with a shared
``_Resources`` and hands a FastAPI lifespan to ``create_app`` that disposes them on shutdown.
"""

from __future__ import annotations

import httpx
import pytest
from fastapi import FastAPI

from utinix.api.app import create_app
from utinix_server.main import (
    _lifespan_from,  # pyright: ignore[reportPrivateUsage] - the tests drive the shutdown path
    _Resources,  # pyright: ignore[reportPrivateUsage]
    _tracked_engine,  # pyright: ignore[reportPrivateUsage]
)


class _FakeEngine:
    """Satisfies ``_Disposable`` structurally; records that it was closed."""

    def __init__(self, name: str, log: list[str]) -> None:
        self._name = name
        self._log = log

    async def dispose(self) -> None:
        self._log.append(f"engine:{self._name}")


class _FailingEngine:
    """A ``_Disposable`` whose ``dispose`` always raises, to pin best-effort shutdown."""

    async def dispose(self) -> None:
        raise RuntimeError("engine already stopped")


class _FakeOidc:
    """Satisfies ``_Closable`` structurally; records that it was closed."""

    def __init__(self, name: str, log: list[str]) -> None:
        self._name = name
        self._log = log

    async def aclose(self) -> None:
        self._log.append(f"oidc:{self._name}")


async def test_lifespan_disposes_every_registered_engine_and_oidc_client() -> None:
    """The lifespan drives ``dispose`` on engines and ``aclose`` on OIDC clients once, on exit."""
    log: list[str] = []
    resources = _Resources()
    resources.engines.extend(_FakeEngine(name, log) for name in ("audit", "main", "extra"))
    resources.oidc_clients.append(_FakeOidc("keystone", log))

    lifespan = _lifespan_from(resources)
    async with lifespan(FastAPI()):
        assert log == []  # nothing closes while the app is still serving
    # Every registered resource closed exactly once; OIDC clients first, then engines.
    assert log == ["oidc:keystone", "engine:audit", "engine:main", "engine:extra"]


async def test_lifespan_keeps_closing_when_one_resource_fails(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """A half-closed pool holds connections across restarts, so one failure must not stop
    shutdown from closing the rest."""
    log: list[str] = []
    resources = _Resources()
    resources.engines.extend([_FailingEngine(), _FakeEngine("good", log)])

    lifespan = _lifespan_from(resources)
    async with lifespan(FastAPI()):
        pass

    assert log == ["engine:good"]
    assert any("server.shutdown.engine_dispose_failed" in rec.message for rec in caplog.records)


async def test_create_app_accepts_a_lifespan_and_still_serves() -> None:
    """``create_app(lifespan=...)`` must accept the entry point's lifespan and serve normally."""
    resources = _Resources()
    app = create_app(lifespan=_lifespan_from(resources))

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://t") as client:
        response = await client.get("/api/v1/healthz")
        assert response.status_code == 200
    await transport.aclose()


async def test_create_app_without_a_lifespan_still_starts() -> None:
    """Tests and single-request embeddings omit ``lifespan``; the app must still start."""
    app = create_app()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://t") as client:
        response = await client.get("/api/v1/healthz")
        assert response.status_code == 200
    await transport.aclose()


async def test_tracked_engine_registers_every_engine_main_opens(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """``_tracked_engine`` is the one place ``main`` opens an engine from, so every engine it
    opens shows up on ``_RESOURCES`` and is reachable by the lifespan."""
    import utinix_server.main as server_main  # noqa: PLC0415 - test-local import

    opened: list[object] = []

    def fake_vault_engine(url: str) -> object:
        del url
        engine = _FakeEngine("vault", [])
        opened.append(engine)
        return engine

    monkeypatch.setattr(server_main.vault, "create_engine", fake_vault_engine)
    monkeypatch.setattr(server_main, "_RESOURCES", _Resources())

    engine = _tracked_engine("postgresql+psycopg://u:p@h/db")

    assert opened == [engine]
    assert server_main._RESOURCES.engines == [engine]  # pyright: ignore[reportPrivateUsage]
