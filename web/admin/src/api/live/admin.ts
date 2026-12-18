// The admin console's read routes (#135): collections, documents, groups, the gateway request
// log, the guardrail decision log, the audit log and readiness. Always the real API (or Prism,
// which serves these from the contract): never the mock registry.
// Types mirror contracts/openapi/admin.yaml by hand until `make contracts` generates the client
// into @utinix/shared (web/AGENTS.md); keep them in step with the YAML.
import { apiFetch, buildPath } from "../client";

export interface Readiness {
  status: "ok" | "degraded";
  version: string;
  components: { name: "database" | "audit_database"; status: "ok" | "down" | "not_configured" }[];
}

export interface Collection {
  id: string;
  name: string;
  description?: string | null;
  status: "active" | "archived";
  privacy_class: "PUB" | "ORG" | "PER" | "CPI" | "RST";
  /** Group names whose members may retrieve from it. */
  default_audience: string[];
  document_count: number;
  created_at: string;
}

export type DocumentVersionStatus = "draft" | "effective" | "superseded" | "withdrawn";

export interface Document {
  id: string;
  title: string;
  created_at: string;
  version_no?: number | null;
  status?: DocumentVersionStatus | null;
  effective_from?: string | null;
  effective_to?: string | null;
  page_count?: number | null;
  approved?: boolean;
}

export interface Group { id: string; name: string; source: "idp" | "local"; member_count: number }

export interface GatewayRequest {
  request_id: string;
  started_at: string;
  route: string;
  alias: string;
  model?: string | null;
  department?: string | null;
  prompt_tokens: number;
  completion_tokens: number;
  latency_ms: number;
  first_token_ms?: number | null;
  outcome: string;
}

export interface ShieldDecision {
  id: string;
  at: string;
  request_id: string;
  stage: "ingress" | "pre_model" | "post_model" | "tool_output";
  rule: string;
  action: "mask" | "block" | "flag" | "log";
  mode: "enforce" | "shadow" | "log_only";
  score?: number | null;
  rule_version?: string | null;
}

export interface AuditEvent {
  id: string;
  at: string;
  actor_kind: "user" | "service" | "system";
  /** A pseudonym, never a user id (I-1). */
  actor_hmac?: string | null;
  action: string;
  object_type: string;
  object_id?: string | null;
  outcome: "success" | "denied" | "failure";
  request_id?: string | null;
}

export type ModelKind = "reason" | "embed" | "rerank" | "guard" | "ocr";

/** One row of the model register (AD-MD-01). */
export interface Model {
  id: string;
  alias: string;
  kind: ModelKind;
  served_model: string;
  digest?: string | null;
  licence?: string | null;
  status: "candidate" | "active" | "retired";
  created_at: string;
  updated_at: string;
}

/** A gateway route and the model alias it serves (AD-GW-02). */
export interface GatewayRoute { id: string; name: string; alias: string; enabled: boolean; created_at: string }

export interface ConsoleMe {
  /** Display name from the identity provider; shown to this person only. */
  name: string;
  department?: string | null;
  roles: string[];
  /** Granted, but this sign-in was too weak for them. */
  withheld_roles: string[];
  permissions: string[];
  level: "pwd" | "mfa" | "phr";
  /** Console routes (patterns from pages/routes.ts) this person may open. */
  pages: string[];
}

export interface Items<T> { items: T[] }
export interface Page<T> extends Items<T> { next_cursor: string | null }

export const getConsoleMe = () => apiFetch<ConsoleMe>("GET", "/admin/v1/me");

export const getReadiness = () => apiFetch<Readiness>("GET", "/admin/v1/health");

export const listCollections = (limit = 200) =>
  apiFetch<Items<Collection>>("GET", "/admin/v1/collections", { query: { limit } });

export const listDocuments = (collectionId: string, limit = 200) =>
  apiFetch<Items<Document>>("GET", buildPath("/admin/v1/collections/{collection_id}/documents", { collection_id: collectionId }), { query: { limit } });

export const listModels = (limit = 200) => apiFetch<Items<Model>>("GET", "/admin/v1/models", { query: { limit } });

export const listGatewayRoutes = (limit = 200) =>
  apiFetch<Items<GatewayRoute>>("GET", "/admin/v1/gateway/routes", { query: { limit } });

export const listGroups = (limit = 200) => apiFetch<Items<Group>>("GET", "/admin/v1/groups", { query: { limit } });

/** The three logs page newest first: pass the previous page's `next_cursor` back as `cursor`. */
const page = <T,>(path: string) => (limit: number, cursor?: string) =>
  apiFetch<Page<T>>("GET", path, { query: { limit, cursor } });

export const listGatewayRequests = page<GatewayRequest>("/admin/v1/gateway/requests");
export const listShieldDecisions = page<ShieldDecision>("/admin/v1/guardrails/decisions");
export const listAuditEvents = page<AuditEvent>("/admin/v1/audit/events");

/** Short local date and time for log rows. */
export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";
