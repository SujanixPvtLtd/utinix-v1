"""The admin console's read routes (#135): collections, documents, groups, the model register
and gateway routes (AD-MD-01, AD-GW-02), the gateway request log, the guardrail decision log, the
audit log and readiness.

`contracts/openapi/admin.yaml` is the source of truth. The Pydantic models are hand-written until
`make contracts` generates them; `tests/contract/test_admin_reads_contract.py` fails on drift.

Every route needs a console sign-in and a role (AD-US-17). The role sets match the row-level
security policies in Vault, which check the same roles again in SQL (I-5): the API refusing is a
clearer answer, the database refusing is the guarantee. All routes are GETs, so the CSRF check in
`authenticate` (mutating methods only) does not apply; the session cookie is SameSite=Strict.
Nothing here returns text, prompts, names or user ids (I-1).
"""

from __future__ import annotations

import base64
import binascii
from collections.abc import Callable
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict

from utinix import __version__
from utinix.api.auth import forbidden, require_permission
from utinix.api.problems import problem_response
from utinix.keystone import Permission, Principal
from utinix.vault.ports import (
    AdminReads,
    AuditEventView,
    AuditReads,
    Before,
    CollectionView,
    DocumentView,
    GatewayRequestView,
    GroupView,
    ModelView,
    RouteView,
    ShieldDecisionView,
)

AdminReadsFor = Callable[[Principal], AdminReads]
AuditReadsFor = Callable[[Principal], AuditReads]

# Who may read what: the roles each Vault policy checks (migrations 0004, 0006 and 0010).
KNOWLEDGE_READERS = ("knowledge_owner", "platform_admin", "auditor")
GROUP_READERS = ("platform_admin", "security_admin", "auditor")
REQUEST_READERS = ("platform_admin", "budget_owner", "auditor")
DECISION_READERS = ("security_admin", "auditor")

Limit = Annotated[int, Query(ge=1, le=200)]
Cursor = Annotated[str | None, Query(min_length=1, max_length=200)]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ReadinessComponent(_Model):
    name: Literal["database", "audit_database"]
    status: Literal["ok", "down", "not_configured"]


class Readiness(_Model):
    status: Literal["ok", "degraded"]
    version: str
    components: list[ReadinessComponent]


class Collection(_Model):
    id: UUID
    name: str
    description: str | None = None
    status: Literal["active", "archived"]
    privacy_class: Literal["PUB", "ORG", "PER", "CPI", "RST"]
    default_audience: list[str]
    document_count: int
    created_at: datetime


class CollectionList(_Model):
    items: list[Collection]


class Document(_Model):
    id: UUID
    title: str
    created_at: datetime
    version_no: int | None = None
    status: Literal["draft", "effective", "superseded", "withdrawn"] | None = None
    effective_from: datetime | None = None
    effective_to: datetime | None = None
    page_count: int | None = None
    approved: bool = False


class DocumentList(_Model):
    items: list[Document]


class Group(_Model):
    id: UUID
    name: str
    source: Literal["idp", "local"]
    member_count: int


class GroupList(_Model):
    items: list[Group]


class Model(_Model):
    id: UUID
    alias: str
    kind: Literal["reason", "embed", "rerank", "guard", "ocr"]
    served_model: str
    digest: str | None = None
    licence: str | None = None
    status: Literal["candidate", "active", "retired"]
    created_at: datetime
    updated_at: datetime


class ModelList(_Model):
    items: list[Model]


class GatewayRoute(_Model):
    id: UUID
    name: str
    alias: str
    enabled: bool
    created_at: datetime


class GatewayRouteList(_Model):
    items: list[GatewayRoute]


class GatewayRequest(_Model):
    request_id: UUID
    started_at: datetime
    route: str
    alias: str
    model: str | None = None
    department: str | None = None
    prompt_tokens: int
    completion_tokens: int
    latency_ms: int
    first_token_ms: int | None = None
    outcome: str


class GatewayRequestPage(_Model):
    items: list[GatewayRequest]
    next_cursor: str | None


class ShieldDecision(_Model):
    id: UUID
    at: datetime
    request_id: UUID
    stage: Literal["ingress", "pre_model", "post_model", "tool_output"]
    rule: str
    action: Literal["mask", "block", "flag", "log"]
    mode: Literal["enforce", "shadow", "log_only"]
    score: float | None = None
    rule_version: str | None = None


class ShieldDecisionPage(_Model):
    items: list[ShieldDecision]
    next_cursor: str | None


class AuditEvent(_Model):
    id: UUID
    at: datetime
    actor_kind: Literal["user", "service", "system"]
    actor_hmac: str | None = None
    action: str
    object_type: str
    object_id: str | None = None
    outcome: Literal["success", "denied", "failure"]
    request_id: UUID | None = None


class AuditEventPage(_Model):
    items: list[AuditEvent]
    next_cursor: str | None


# --- cursors ----------------------------------------------------------------------------------


def encode_cursor(at: datetime, key: UUID) -> str:
    """Opaque to clients: the last row's (time, id), so the next page starts strictly after it."""
    raw = f"{at.isoformat()}|{key}".encode("ascii")
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def decode_cursor(cursor: str | None) -> Before | JSONResponse | None:
    if cursor is None:
        return None
    try:
        raw = base64.urlsafe_b64decode(cursor + "=" * (-len(cursor) % 4)).decode("ascii")
        at, key = raw.split("|", 1)
        when = datetime.fromisoformat(at)
        if when.tzinfo is None:
            raise ValueError("naive cursor time")
        return when, UUID(key)
    except (binascii.Error, UnicodeDecodeError, ValueError):
        # The cursor is not echoed: it is caller input (I-1).
        return problem_response(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            title="The cursor is not valid",
            code="cursor_invalid",
            detail="Pass back the next_cursor of the previous page unchanged.",
        )


def _next(rows: list[tuple[datetime, UUID]], limit: int) -> str | None:
    return encode_cursor(*rows[-1]) if len(rows) == limit else None


# --- routes -----------------------------------------------------------------------------------


async def _caller(
    request: Request, permission: Permission, roles: tuple[str, ...] = ()
) -> Principal | JSONResponse:
    who = await require_permission(request, permission)
    if isinstance(who, JSONResponse):
        return who
    if roles and not who.has_any_role(*roles):
        return forbidden(f"This needs one of these roles: {', '.join(roles)}.")
    return who


def _audit_unavailable() -> JSONResponse:
    return problem_response(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        title="The audit log is not available",
        code="audit_reader_unavailable",
        detail="This server has no audit reader configured.",
    )


def build_router(reads_for: AdminReadsFor, audit_for: AuditReadsFor | None) -> APIRouter:
    """Wire the admin reads to per-caller Vault adapters (scoped to the caller's org and roles)."""
    router = APIRouter()

    @router.get("/admin/v1/health", operation_id="getAdminReadiness", response_model=Readiness)
    async def get_readiness(request: Request) -> Readiness | JSONResponse:
        who = await _caller(request, Permission.VIEW_DASHBOARDS)
        if isinstance(who, JSONResponse):
            return who
        database = "ok" if await reads_for(who).ping() else "down"
        audit = "not_configured"
        if audit_for is not None:
            audit = "ok" if await audit_for(who).ping() else "down"
        components = [
            ReadinessComponent(name="database", status=database),
            ReadinessComponent(name="audit_database", status=audit),
        ]
        healthy = all(c.status != "down" for c in components)
        return Readiness(
            status="ok" if healthy else "degraded", version=__version__, components=components
        )

    @router.get(
        "/admin/v1/collections", operation_id="listCollections", response_model=CollectionList
    )
    async def list_collections(
        request: Request, limit: Limit = 50
    ) -> CollectionList | JSONResponse:
        who = await _caller(request, Permission.VIEW_DASHBOARDS, KNOWLEDGE_READERS)
        if isinstance(who, JSONResponse):
            return who
        found = await reads_for(who).collections(limit)
        return CollectionList(items=[_collection(c) for c in found])

    @router.get(
        "/admin/v1/collections/{collection_id}/documents",
        operation_id="listCollectionDocuments",
        response_model=DocumentList,
    )
    async def list_documents(
        request: Request, collection_id: UUID, limit: Limit = 50
    ) -> DocumentList | JSONResponse:
        who = await _caller(request, Permission.VIEW_DASHBOARDS, KNOWLEDGE_READERS)
        if isinstance(who, JSONResponse):
            return who
        found = await reads_for(who).documents(collection_id, limit)
        if found is None:
            return problem_response(
                status_code=status.HTTP_404_NOT_FOUND,
                title="No such collection",
                code="collection_not_found",
                detail="The collection id is unknown in this organisation.",
            )
        return DocumentList(items=[_document(d) for d in found])

    @router.get("/admin/v1/groups", operation_id="listGroups", response_model=GroupList)
    async def list_groups(request: Request, limit: Limit = 50) -> GroupList | JSONResponse:
        who = await _caller(request, Permission.VIEW_DASHBOARDS, GROUP_READERS)
        if isinstance(who, JSONResponse):
            return who
        found = await reads_for(who).groups(limit)
        return GroupList(items=[_group(g) for g in found])

    # Register and routes are reference data for every admin role; read-only in P0 (Forge and
    # Conduit's worker write them).
    @router.get("/admin/v1/models", operation_id="listModels", response_model=ModelList)
    async def list_models(request: Request, limit: Limit = 50) -> ModelList | JSONResponse:
        who = await _caller(request, Permission.VIEW_DASHBOARDS)
        if isinstance(who, JSONResponse):
            return who
        return ModelList(items=[_model(m) for m in await reads_for(who).models(limit)])

    @router.get(
        "/admin/v1/gateway/routes",
        operation_id="listGatewayRoutes",
        response_model=GatewayRouteList,
    )
    async def list_routes(request: Request, limit: Limit = 50) -> GatewayRouteList | JSONResponse:
        who = await _caller(request, Permission.VIEW_DASHBOARDS)
        if isinstance(who, JSONResponse):
            return who
        return GatewayRouteList(items=[_route(r) for r in await reads_for(who).routes(limit)])

    @router.get(
        "/admin/v1/gateway/requests",
        operation_id="listGatewayRequests",
        response_model=GatewayRequestPage,
    )
    async def list_requests(
        request: Request, limit: Limit = 50, cursor: Cursor = None
    ) -> GatewayRequestPage | JSONResponse:
        who = await _caller(request, Permission.VIEW_DASHBOARDS, REQUEST_READERS)
        if isinstance(who, JSONResponse):
            return who
        before = decode_cursor(cursor)
        if isinstance(before, JSONResponse):
            return before
        found = await reads_for(who).gateway_requests(limit, before)
        return GatewayRequestPage(
            items=[_request(r) for r in found],
            next_cursor=_next([(r.started_at, r.request_id) for r in found], limit),
        )

    @router.get(
        "/admin/v1/guardrails/decisions",
        operation_id="listShieldDecisions",
        response_model=ShieldDecisionPage,
    )
    async def list_decisions(
        request: Request, limit: Limit = 50, cursor: Cursor = None
    ) -> ShieldDecisionPage | JSONResponse:
        who = await _caller(request, Permission.VIEW_DASHBOARDS, DECISION_READERS)
        if isinstance(who, JSONResponse):
            return who
        before = decode_cursor(cursor)
        if isinstance(before, JSONResponse):
            return before
        found = await reads_for(who).shield_decisions(limit, before)
        return ShieldDecisionPage(
            items=[_decision(d) for d in found],
            next_cursor=_next([(d.at, d.id) for d in found], limit),
        )

    @router.get(
        "/admin/v1/audit/events", operation_id="listAuditEvents", response_model=AuditEventPage
    )
    async def list_audit(
        request: Request, limit: Limit = 50, cursor: Cursor = None
    ) -> AuditEventPage | JSONResponse:
        who = await _caller(request, Permission.VIEW_AUDIT_LOG)
        if isinstance(who, JSONResponse):
            return who
        if audit_for is None:
            return _audit_unavailable()
        before = decode_cursor(cursor)
        if isinstance(before, JSONResponse):
            return before
        found = await audit_for(who).events(limit, before)
        return AuditEventPage(
            items=[_event(e) for e in found],
            next_cursor=_next([(e.at, e.id) for e in found], limit),
        )

    return router


def _collection(c: CollectionView) -> Collection:
    return Collection(
        id=c.id,
        name=c.name,
        description=c.description,
        status=c.status,
        privacy_class=c.privacy_class,
        default_audience=list(c.default_audience),
        document_count=c.document_count,
        created_at=c.created_at,
    )


def _document(d: DocumentView) -> Document:
    return Document(
        id=d.id,
        title=d.title,
        created_at=d.created_at,
        version_no=d.version_no,
        status=d.status,
        effective_from=d.effective_from,
        effective_to=d.effective_to,
        page_count=d.page_count,
        approved=d.approved,
    )


def _group(g: GroupView) -> Group:
    return Group(id=g.id, name=g.name, source=g.source, member_count=g.member_count)


def _request(r: GatewayRequestView) -> GatewayRequest:
    return GatewayRequest(
        request_id=r.request_id,
        started_at=r.started_at,
        route=r.route,
        alias=r.alias,
        model=r.model,
        department=r.department,
        prompt_tokens=r.prompt_tokens,
        completion_tokens=r.completion_tokens,
        latency_ms=r.latency_ms,
        first_token_ms=r.first_token_ms,
        outcome=r.outcome,
    )


def _decision(d: ShieldDecisionView) -> ShieldDecision:
    return ShieldDecision(
        id=d.id,
        at=d.at,
        request_id=d.request_id,
        stage=d.stage,
        rule=d.rule,
        action=d.action,
        mode=d.mode,
        score=d.score,
        rule_version=d.rule_version,
    )


def _model(m: ModelView) -> Model:
    return Model(
        id=m.id,
        alias=m.alias,
        kind=m.kind,
        served_model=m.served_model,
        digest=m.digest,
        licence=m.licence,
        status=m.status,
        created_at=m.created_at,
        updated_at=m.updated_at,
    )


def _route(r: RouteView) -> GatewayRoute:
    return GatewayRoute(
        id=r.id, name=r.name, alias=r.alias, enabled=r.enabled, created_at=r.created_at
    )


def _event(e: AuditEventView) -> AuditEvent:
    return AuditEvent(
        id=e.id,
        at=e.at,
        actor_kind=e.actor_kind,
        actor_hmac=e.actor_hmac,
        action=e.action,
        object_type=e.object_type,
        object_id=e.object_id,
        outcome=e.outcome,
        request_id=e.request_id,
    )


__all__ = [
    "AdminReadsFor",
    "AuditEvent",
    "AuditEventPage",
    "AuditReadsFor",
    "Collection",
    "CollectionList",
    "Document",
    "DocumentList",
    "GatewayRequest",
    "GatewayRequestPage",
    "Group",
    "GroupList",
    "Readiness",
    "ShieldDecision",
    "ShieldDecisionPage",
    "build_router",
    "decode_cursor",
    "encode_cursor",
]
