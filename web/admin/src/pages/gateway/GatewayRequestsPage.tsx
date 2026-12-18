// AI gateway › Request log (/gateway/requests). Live: GET /admin/v1/gateway/requests (#135).
// Counts, timings and outcomes only: no prompt, answer or user id (I-1).
import { listGatewayRequests, when, type GatewayRequest } from "../../api/live/admin";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section, StatusChip, useCursorPages } from "../../components";

type Row = GatewayRequest & { id: string };

const columns: Column<Row>[] = [
  { label: "Time", width: "15%", render: (r) => <RichCell text={when(r.started_at)} /> },
  { label: "Request", width: "20%", render: (r) => <RichCell text={r.request_id.slice(0, 8)} code /> },
  { label: "Dept", width: "13%", render: (r) => <RichCell text={r.department ?? ""} /> },
  { label: "Route → model", width: "22%", render: (r) => <RichCell text={`${r.route} → ${r.model ?? r.alias}`} /> },
  { label: "Tokens", width: "10%", align: "right", render: (r) => <RichCell text={String(r.prompt_tokens + r.completion_tokens)} /> },
  { label: "Latency", width: "10%", align: "right", render: (r) => <RichCell text={`${(r.latency_ms / 1000).toFixed(1)} s`} /> },
  { label: "Outcome", width: "10%", render: (r) => <StatusChip label={r.outcome} tone={r.outcome === "ok" ? "ok" : "warn"} /> },
];

export default function GatewayRequestsPage() {
  const { query, pager } = useCursorPages("admin.gatewayRequests", listGatewayRequests, (r) => ({ ...r, id: r.request_id }));
  return (
    <Section>
      <PageHeader title="Request log" subtitle="Every call through the gateway, newest first. Prompts and answers are never stored here." actions={pager} />
      <DataTable query={query} columns={columns} />
    </Section>
  );
}
