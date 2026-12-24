// Monitoring & audit › Audit log and Traces (Pulse, AD-MO-05/06): always the real API, like
// ./ingestions.ts. Types mirror contracts/openapi/admin.yaml (listAuditEvents, getSiemStatus,
// exportAuditEvents, findTrace) by hand until `make contracts` generates the client into
// @utinix/shared (web/AGENTS.md); keep them in step with the YAML.
// Who acted arrives as a name worked out on the server; no hash or user id reaches the browser.
import type { TraceSpan } from "../types/common";
import { apiFetch, apiFetchResponse } from "../client";

export type AuditDays = 7 | 30 | 180;
export type ActorKind = "user" | "service" | "system";
export type AuditOutcome = "success" | "denied" | "failure";

export interface AuditRow {
  /** The event's sequence number in the org's hash chain. */
  id: string;
  /** IST, e.g. "Dec 11 14:31". */
  time: string;
  at: string;
  actor: string;
  actorKind: ActorKind;
  event: string;
  outcome: AuditOutcome;
  target: string;
  ip: string;
  requestId?: string;
}

export interface AuditList {
  items: AuditRow[];
  /** Counted up to 10,000; `totalCapped` says there are more. */
  total: number;
  totalCapped: boolean;
  /** Pass back as `cursor` for older rows. */
  nextCursor?: string;
}

export interface AuditListParams {
  q?: string | undefined;
  days: AuditDays;
  limit?: number | undefined;
  cursor?: string | undefined;
}

export interface SiemStatus {
  ok: boolean;
  message: string;
  behind: number;
  lastSentAt?: string;
  lastError?: string;
}

export type TraceStatus = "answered" | "refused" | "in_progress" | "unfinished";

export interface Trace {
  requestId: string;
  status: TraceStatus;
  startedAt: string;
  /** IST, e.g. "Dec 11, 14:31:08". */
  time: string;
  durationMs?: number;
  actor: string;
  spans: TraceSpan[];
  /** What the trace could not see or had to approximate. */
  notes: string[];
}

export const listAuditEvents = ({ q, days, limit, cursor }: AuditListParams) =>
  apiFetch<AuditList>("GET", "/admin/v1/monitoring/audit", { query: { q: q?.trim() || undefined, days, limit, cursor } });

export const getSiemStatus = () => apiFetch<SiemStatus>("POST", "/admin/v1/monitoring/audit/actions/siem-status");

export const findTrace = (requestId: string) =>
  apiFetch<Trace>("POST", "/admin/v1/monitoring/traces/actions/find", { body: { requestId } });

/** A request id is a UUID; anything else is refused before it is sent. */
export const isRequestId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());

/** The export is a CSV file, not JSON. The server records the export itself in the audit log. */
export async function exportAuditEvents({ q, days }: { q?: string; days: AuditDays }): Promise<{ blob: Blob; filename: string }> {
  const body = { days, ...(q?.trim() ? { q: q.trim() } : {}) };
  const res = await apiFetchResponse("POST", "/admin/v1/monitoring/audit/actions/export", { body, accept: "text/csv" });
  const named = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "");
  return { blob: await res.blob(), filename: named?.[1] ?? "utinix-audit.csv" };
}
