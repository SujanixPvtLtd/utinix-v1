// AI gateway › Request log (/gateway/requests), on the real gateway log (Conduit).
// Data: GET /admin/v1/gateway/requests (latest 200). No prompt text is stored (I-1); the user is
// a keyed reference, never a name (I-2).
import { useQuery } from "@tanstack/react-query";
import { count, fetchRequests, inr, ms, outcomeLabel, type GatewayRequestItem } from "../../api/live/gateway";
import type { ListResponse } from "../../api/types/common";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section } from "../../components";

type Row = GatewayRequestItem & { id: string };

const time = (iso: string): string =>
  new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

const cols: Column<Row>[] = [
  { label: "Time", width: "13%", render: (r) => <RichCell text={time(r.started_at)} /> },
  { label: "Request", width: "11%", render: (r) => <RichCell text={r.request_id.slice(0, 8)} code /> },
  { label: "Dept", width: "13%", render: (r) => <RichCell text={r.department ?? "—"} /> },
  { label: "Route → model", width: "21%", render: (r) => <RichCell text={`${r.alias} → ${r.model ?? "—"}`} note={r.outside ? "Outside provider" : undefined} /> },
  { label: "Tokens", width: "11%", align: "right", render: (r) => <RichCell text={count(r.prompt_tokens + r.completion_tokens)} note={`${count(r.prompt_tokens)} in / ${count(r.completion_tokens)} out`} /> },
  { label: "Latency", width: "10%", align: "right", render: (r) => <RichCell text={ms(r.latency_ms)} note={r.first_token_ms === null ? undefined : `first ${ms(r.first_token_ms)}`} /> },
  { label: "Status", width: "10%", align: "right", render: (r) => <RichCell status={outcomeLabel(r.outcome)} note={r.outcome === "ok" ? undefined : r.outcome} /> },
  { label: "Cost", width: "11%", align: "right", render: (r) => <RichCell text={inr(r.cost_inr)} /> },
];

export default function GatewayRequestsPage() {
  const requests = useQuery({
    queryKey: ["live.gateway.requests", 200],
    queryFn: async (): Promise<ListResponse<Row>> => {
      const page = await fetchRequests({ limit: 200 });
      return { items: page.items.map((r) => ({ ...r, id: r.request_id })), total: page.items.length };
    },
  });
  return (
    <Section>
      <PageHeader title={"Request log"} subtitle={"Every call through the gateway, newest first. Prompts are not stored: counts, timing and cost only."} />
      <DataTable query={requests} columns={cols} />
    </Section>
  );
}
