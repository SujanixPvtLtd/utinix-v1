// The /admin/v1/gateway read routes the backend serves (Conduit, contracts/openapi/admin.yaml).
// Counts, tokens, latency and cost only: the gateway log stores no prompt text (I-1), and the
// user is a keyed reference, never a name (I-2). Not in the endpoint registry, so the mock server
// lets these calls through to the API even while sample data is on for the other pages.
import { useQuery } from "@tanstack/react-query";
import { apiFetch, type QueryParams } from "../client";

export interface OutcomeCount {
  outcome: string;
  requests: number;
}

export interface AliasStats {
  alias: string;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  p50_latency_ms: number | null;
  p95_latency_ms: number | null;
  p95_first_token_ms: number | null;
  cost_inr: number | null;
}

export interface GatewayOverview {
  since: string;
  until: string;
  requests: number;
  refused: number;
  failed: number;
  outside_requests: number;
  cost_inr: number | null;
  by_outcome: OutcomeCount[];
  by_alias: AliasStats[];
}

export interface UsageRow {
  key: string | null;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_inr: number | null;
}

export interface GatewayUsage {
  since: string;
  until: string;
  group_by: "department" | "alias" | "day" | "hour";
  priced: boolean;
  rows: UsageRow[];
}

export interface GatewayBudgetRow {
  department: string | null;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_inr: number | null;
  /** Null while no monthly budget is set. */
  limit_inr: number | null;
  used_pct: number | null;
}

export interface GatewayBudgets {
  since: string;
  until: string;
  enabled: boolean;
  priced: boolean;
  rows: GatewayBudgetRow[];
  total: UsageRow;
}

/** Whether a department holds a key; never the key itself. */
export interface GatewayKeyRow {
  department: string;
  internal_key: boolean;
  external_key: boolean;
  requests_30d: number;
  last_request_at: string | null;
}

export interface GatewayKeys {
  key_file: boolean;
  claude_enabled: boolean;
  rows: GatewayKeyRow[];
}

export interface GatewayRequestItem {
  request_id: string;
  started_at: string;
  alias: string;
  model: string | null;
  provider: "ours" | "anthropic";
  outside: boolean;
  department: string | null;
  user_ref: string;
  reserved_tokens: number;
  prompt_tokens: number;
  completion_tokens: number;
  latency_ms: number;
  first_token_ms: number | null;
  outcome: string;
  cost_inr: number | null;
}

export interface GatewayRequestPage {
  items: GatewayRequestItem[];
  next_cursor: string | null;
}

export interface GatewayAlias {
  alias: string;
  purpose: string;
  server: string;
  provider: "ours" | "anthropic";
  model: string;
  outside: boolean;
  thinking: boolean;
  max_output_tokens: number;
  first_token_timeout_s: number;
  total_timeout_s: number;
  max_concurrent: number | null;
  counted_as_question: boolean;
  price_input_per_mtok: number | null;
  price_output_per_mtok: number | null;
}

export interface GatewayRouting {
  route: string;
  engine: "vllm" | "litellm";
  max_concurrent: number;
  claude_enabled: boolean;
  proxy: { timeout_s: number; retries: number; cooldowns: boolean; background_health_checks: boolean } | null;
  aliases: GatewayAlias[];
}

export interface GatewayPolicies {
  limits: {
    user_questions_per_minute: number;
    user_tokens_per_minute: number;
    user_burst_tokens: number;
    department_tokens_per_minute: number;
    department_burst_tokens: number;
  };
  max_context_tokens: number;
  max_input_chars: number;
  max_messages: number;
  request_log_retention_days: number;
  stores_prompt_text: boolean;
  outside_models: string[];
  monthly_budgets_enabled: boolean;
  locked: { key: string; label: string; value: string }[];
}

const get = <T>(path: string, query?: QueryParams) => apiFetch<T>("GET", `/admin/v1/gateway/${path}`, query ? { query } : {});

export const fetchOverview = (hours = 24) => get<GatewayOverview>("overview", { hours });
export const fetchUsage = (groupBy: GatewayUsage["group_by"], since?: string) => get<GatewayUsage>("usage", { group_by: groupBy, since });
export const fetchRequests = (query: QueryParams) => get<GatewayRequestPage>("requests", query);
export const fetchRouting = () => get<GatewayRouting>("routing");
export const fetchPolicies = () => get<GatewayPolicies>("policies");
export const fetchBudgets = () => get<GatewayBudgets>("budgets");
export const fetchKeys = () => get<GatewayKeys>("keys");

/** The last `hours` hours (24 = today's view). */
export const useGatewayOverview = (hours = 24) => useQuery({ queryKey: ["live.gateway.overview", hours], queryFn: () => fetchOverview(hours) });
/** Usage grouped by department, model alias or day, from `since` (default: the API's own window). */
export const useGatewayUsage = (groupBy: GatewayUsage["group_by"], since?: string) =>
  useQuery({ queryKey: ["live.gateway.usage", groupBy, since], queryFn: () => fetchUsage(groupBy, since) });
export const useGatewayRouting = () => useQuery({ queryKey: ["live.gateway.routing"], queryFn: fetchRouting });
export const useGatewayPolicies = () => useQuery({ queryKey: ["live.gateway.policies"], queryFn: fetchPolicies });

/** 00:00 on the 1st of this month, India time, as an ISO instant (the utility's billing month). */
export const monthStart = (now = new Date()): string => {
  const ist = new Date(now.getTime() + 330 * 60_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - 330 * 60_000).toISOString();
};
export const daysAgo = (days: number, now = new Date()): string => new Date(now.getTime() - days * 86_400_000).toISOString();

// Display helpers, Indian number grouping as the rest of the console uses.
const nf = new Intl.NumberFormat("en-IN");
export const count = (n: number): string => nf.format(n);
export const tokens = (n: number): string =>
  n >= 10_000_000 ? `${(n / 1_000_000).toFixed(0)} M` : n >= 100_000 ? `${(n / 1_000_000).toFixed(1)} M` : n >= 1_000 ? `${(n / 1_000).toFixed(1)} K` : String(n);
export const ms = (n: number | null): string => (n === null ? "—" : n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${String(n)} ms`);
export const inr = (n: number | null): string => (n === null ? "not priced" : `₹${n.toFixed(2)}`);
export const pct = (part: number, whole: number): number => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** A gateway outcome as the status label the console colours. */
export const outcomeLabel = (outcome: string): string =>
  outcome === "ok" ? "OK" : outcome === "refused" ? "Refused" : outcome === "cancelled" ? "Cancelled" : "Failed";
