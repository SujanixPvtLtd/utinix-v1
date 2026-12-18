"""Postgres adapters for the admin console's reads (#135): `AdminReads` and `AuditReads`.

Each call is one read-only transaction that sets `app.org_id` and the caller's roles with
`set_config(..., true)`, so they end with the transaction. Row-level security decides what is
visible; the WHERE clauses below only order and page. Selected columns are metadata, counts and
typed codes: never text, prompts, names or user ids (I-1).

Owner: Vault (Indra).
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import AsyncGenerator, Sequence
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any, cast

from sqlalchemy import RowMapping, TextClause
from sqlalchemy import text as sql
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from utinix.vault.ports import (
    AuditEventView,
    Before,
    CollectionView,
    DocumentView,
    GatewayRequestView,
    GroupView,
    RequestStats,
    ShieldDecisionView,
    ShieldStats,
)

_log = logging.getLogger("utinix.vault")

_COLLECTIONS = sql(
    "SELECT c.id, c.name, c.description, c.status, c.privacy_class, c.default_audience, "
    "c.created_at, (SELECT count(*) FROM knowledge.document d WHERE d.collection_id = c.id) "
    "AS document_count FROM knowledge.collection c ORDER BY c.name LIMIT :limit"
)
_COLLECTION_EXISTS = sql("SELECT 1 FROM knowledge.collection WHERE id = :c")
_DOCUMENTS = sql(
    "SELECT d.id, d.title, d.created_at, v.version_no, v.status, lower(v.valid) AS effective_from, "
    "upper(v.valid) AS effective_to, v.page_count, (v.approved_at IS NOT NULL) AS approved "
    "FROM knowledge.document d LEFT JOIN LATERAL (SELECT * FROM knowledge.document_version dv "
    "WHERE dv.document_id = d.id ORDER BY dv.version_no DESC LIMIT 1) v ON true "
    "WHERE d.collection_id = :c ORDER BY d.created_at DESC, d.id DESC LIMIT :limit"
)
_GROUPS = sql(
    "SELECT g.id, g.name, g.source, (SELECT count(*) FROM identity.group_member m "
    "WHERE m.group_id = g.id) AS member_count FROM identity.user_group g ORDER BY g.name "
    "LIMIT :limit"
)
# `CAST(:t AS timestamptz) IS NULL` makes the first page and later pages one statement.
_REQUESTS = sql(
    "SELECT request_id, started_at, route, alias, model, department, prompt_tokens, "
    "completion_tokens, latency_ms, first_token_ms, outcome FROM gateway.gateway_request "
    "WHERE CAST(:t AS timestamptz) IS NULL "
    "OR (started_at, request_id) < (CAST(:t AS timestamptz), :k) "
    "ORDER BY started_at DESC, request_id DESC LIMIT :limit"
)
_DECISIONS = sql(
    "SELECT id, at, request_id, stage, rule, action, mode, score, rule_version "
    "FROM governance.shield_decision "
    "WHERE CAST(:t AS timestamptz) IS NULL OR (at, id) < (CAST(:t AS timestamptz), :k) "
    "ORDER BY at DESC, id DESC LIMIT :limit"
)
_EVENTS = sql(
    "SELECT id, at, actor_kind, actor_hmac, action, object_type, object_id, outcome, request_id "
    "FROM audit.audit_event "
    "WHERE CAST(:t AS timestamptz) IS NULL OR (at, id) < (CAST(:t AS timestamptz), :k) "
    "ORDER BY at DESC, id DESC LIMIT :limit"
)
# Overview figures (AD-SH-11): counts, a percentile and distinct pseudonyms; no rows leave.
_REQUEST_STATS = sql(
    "SELECT count(*) FILTER (WHERE started_at >= :today) AS today, "
    "count(*) FILTER (WHERE started_at >= :today - interval '7 days' "
    "AND started_at < :now - interval '7 days') AS same_day_last_week, "
    "count(*) FILTER (WHERE started_at >= :today AND outcome = 'ok') AS answered_today, "
    "percentile_disc(0.95) WITHIN GROUP (ORDER BY first_token_ms) "
    "FILTER (WHERE started_at >= :today) AS first_token_p95_ms, "
    "count(DISTINCT user_hmac) FILTER (WHERE started_at >= :now - interval '30 days') "
    "AS active_staff_30d FROM gateway.gateway_request "
    "WHERE started_at >= least(:today - interval '29 days', :now - interval '30 days')"
)
_REQUESTS_PER_DAY = sql(
    "SELECT d.day, count(r.request_id) AS n FROM generate_series(:today - interval '29 days', "
    ":today, interval '1 day') AS d(day) LEFT JOIN gateway.gateway_request r "
    "ON r.started_at >= d.day AND r.started_at < d.day + interval '1 day' "
    "GROUP BY d.day ORDER BY d.day"
)
_SHIELD_STATS = sql(
    "SELECT count(DISTINCT request_id) FILTER (WHERE stage = 'ingress') AS checked_in, "
    "count(DISTINCT request_id) FILTER (WHERE stage = 'post_model') AS checked_out, "
    "count(*) FILTER (WHERE action = 'block' AND mode = 'enforce') AS blocked "
    "FROM governance.shield_decision WHERE at >= :today"
)
_CONTEXT = sql("SELECT set_config('app.org_id', :o, true), set_config('app.user_roles', :r, true)")


@asynccontextmanager
async def _scoped(
    engine: AsyncEngine, org_id: uuid.UUID, roles: Sequence[str]
) -> AsyncGenerator[AsyncConnection]:
    async with engine.begin() as conn:
        await conn.execute(sql("SET TRANSACTION READ ONLY"))
        await conn.execute(_CONTEXT, {"o": str(org_id), "r": ",".join(roles)})
        yield conn


async def _rows(
    engine: AsyncEngine,
    org_id: uuid.UUID,
    roles: Sequence[str],
    statement: TextClause,
    params: dict[str, object],
) -> Sequence[RowMapping]:
    async with _scoped(engine, org_id, roles) as conn:
        return (await conn.execute(statement, params)).mappings().all()


def _page(limit: int, before: Before | None) -> dict[str, object]:
    return {"limit": limit, "t": before[0] if before else None, "k": before[1] if before else None}


async def _ping(engine: AsyncEngine) -> bool:
    try:
        async with engine.connect() as conn:
            await conn.execute(sql("SELECT 1"))
    except (SQLAlchemyError, OSError) as failure:
        _log.warning("vault.ping.failed", extra={"error.type": type(failure).__name__})
        return False
    return True


class PostgresAdminReads:
    """`AdminReads` as `utinix_api`, scoped to one caller's organisation and roles."""

    def __init__(self, engine: AsyncEngine, org_id: uuid.UUID, roles: Sequence[str]) -> None:
        self._engine = engine
        self._org = org_id
        self._roles = tuple(roles)

    async def _rows(self, statement: TextClause, params: dict[str, object]) -> Sequence[RowMapping]:
        return await _rows(self._engine, self._org, self._roles, statement, params)

    async def ping(self) -> bool:
        return await _ping(self._engine)

    async def collections(self, limit: int) -> list[CollectionView]:
        return [
            CollectionView(
                id=m["id"],
                name=m["name"],
                description=m["description"],
                status=m["status"],
                privacy_class=m["privacy_class"],
                default_audience=tuple(m["default_audience"]),
                document_count=int(m["document_count"]),
                created_at=m["created_at"],
            )
            for m in await self._rows(_COLLECTIONS, {"limit": limit})
        ]

    async def documents(self, collection_id: uuid.UUID, limit: int) -> list[DocumentView] | None:
        async with _scoped(self._engine, self._org, self._roles) as conn:
            if (await conn.execute(_COLLECTION_EXISTS, {"c": collection_id})).first() is None:
                return None
            found = await conn.execute(_DOCUMENTS, {"c": collection_id, "limit": limit})
            rows = found.mappings().all()
        return [
            DocumentView(
                id=m["id"],
                title=m["title"],
                created_at=m["created_at"],
                version_no=m["version_no"],
                status=m["status"],
                effective_from=_finite(m["effective_from"]),
                effective_to=_finite(m["effective_to"]),
                page_count=m["page_count"],
                approved=bool(m["approved"]),
            )
            for m in rows
        ]

    async def groups(self, limit: int) -> list[GroupView]:
        return [
            GroupView(
                id=m["id"],
                name=m["name"],
                source=m["source"],
                member_count=int(m["member_count"]),
            )
            for m in await self._rows(_GROUPS, {"limit": limit})
        ]

    async def gateway_requests(self, limit: int, before: Before | None) -> list[GatewayRequestView]:
        return [
            GatewayRequestView(**cast("dict[str, Any]", dict(m)))
            for m in await self._rows(_REQUESTS, _page(limit, before))
        ]

    async def request_stats(self, day_start: datetime, now: datetime) -> RequestStats:
        times = {"today": day_start, "now": now}
        async with _scoped(self._engine, self._org, self._roles) as conn:
            m = (await conn.execute(_REQUEST_STATS, times)).mappings().one()
            days = (await conn.execute(_REQUESTS_PER_DAY, times)).mappings().all()
        p95 = m["first_token_p95_ms"]
        return RequestStats(
            today=int(m["today"]),
            same_day_last_week=int(m["same_day_last_week"]),
            answered_today=int(m["answered_today"]),
            first_token_p95_ms=None if p95 is None else int(p95),
            active_staff_30d=int(m["active_staff_30d"]),
            per_day=tuple(int(d["n"]) for d in days),
        )

    async def shield_stats(self, day_start: datetime) -> ShieldStats:
        m = (await self._rows(_SHIELD_STATS, {"today": day_start}))[0]
        return ShieldStats(
            checked_in=int(m["checked_in"]),
            checked_out=int(m["checked_out"]),
            blocked=int(m["blocked"]),
        )

    async def shield_decisions(self, limit: int, before: Before | None) -> list[ShieldDecisionView]:
        rows = await self._rows(_DECISIONS, _page(limit, before))
        return [
            ShieldDecisionView(
                **{k: v for k, v in m.items() if k != "score"},
                score=None if m["score"] is None else float(m["score"]),
            )
            for m in rows
        ]


class PostgresAuditReads:
    """`AuditReads` on `utinix_audit` as a user in `utinix_auditor` (SELECT only)."""

    def __init__(self, engine: AsyncEngine, org_id: uuid.UUID) -> None:
        self._engine = engine
        self._org = org_id

    async def ping(self) -> bool:
        return await _ping(self._engine)

    async def events(self, limit: int, before: Before | None) -> list[AuditEventView]:
        rows = await _rows(self._engine, self._org, (), _EVENTS, _page(limit, before))
        return [AuditEventView(**cast("dict[str, Any]", dict(m))) for m in rows]


def _finite(value: object) -> datetime | None:
    """An unbounded range end (`valid` open on one side) is None, not a sentinel date."""
    return value if isinstance(value, datetime) else None
