// AI gateway › Budgets (/gateway/budgets), on the real gateway log (Conduit).
// Data: GET /admin/v1/gateway/budgets: each department's spend this month, India time. No monthly
// limit is set yet, so none is shown; setting one is a policy change (four-eyes, I-9).
import { useQuery } from "@tanstack/react-query";
import { count, fetchBudgets, inr, tokens, type GatewayBudgetRow } from "../../api/live/gateway";
import type { ListResponse } from "../../api/types/common";
import type { Column } from "../../components";
import { DataTable, Loadable, PageHeader, RichCell, Section, StatGrid, StatusChip } from "../../components";

type Row = GatewayBudgetRow & { id: string };

const cols: Column<Row>[] = [
  { label: "Department", width: "24%", render: (r) => <RichCell text={r.department ?? "No department"} bold /> },
  { label: "Requests", width: "14%", align: "right", render: (r) => <RichCell text={count(r.requests)} /> },
  { label: "Tokens", width: "18%", align: "right", render: (r) => <RichCell text={tokens(r.prompt_tokens + r.completion_tokens)} note={`${tokens(r.prompt_tokens)} in / ${tokens(r.completion_tokens)} out`} /> },
  { label: "Spent this month", width: "16%", align: "right", render: (r) => <RichCell text={inr(r.cost_inr)} /> },
  { label: "Monthly budget", width: "14%", align: "right", render: (r) => <RichCell text={r.limit_inr === null ? "Not set" : inr(r.limit_inr)} /> },
  { label: "Used", width: "14%", align: "right", render: (r) => (r.used_pct === null ? <RichCell text={"—"} /> : <RichCell text={`${String(Math.round(r.used_pct))}%`} pct={r.used_pct} />) },
];

export default function GatewayBudgetsPage() {
  const budgets = useQuery({ queryKey: ["live.gateway.budgets"], queryFn: fetchBudgets });
  const rows = useQuery({
    queryKey: ["live.gateway.budgets.rows", budgets.dataUpdatedAt],
    enabled: budgets.isSuccess,
    queryFn: (): ListResponse<Row> => {
      const items = (budgets.data?.rows ?? []).map((r) => ({ ...r, id: r.department ?? "none" }));
      return { items, total: items.length };
    },
  });
  const since = budgets.data ? new Date(budgets.data.since).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" }) : "";
  return (
    <Section>
      <PageHeader
        title={"Budgets"}
        subtitle={`What each department has spent through the gateway since ${since}.`}
        actions={budgets.data ? <StatusChip label={budgets.data.enabled ? "Monthly budgets enforced" : "Monthly budgets not set yet"} tone={budgets.data.enabled ? "ok" : "mut"} /> : null}
      />
      <Loadable query={budgets}>
        {(d) => (
          <StatGrid
            stats={[
              { label: "Requests this month", value: count(d.total.requests), tone: "pri" },
              { label: "Tokens this month", value: tokens(d.total.prompt_tokens + d.total.completion_tokens), tone: "sec" },
              { label: "Spent this month", value: inr(d.total.cost_inr), tone: "ok", note: d.priced ? "At catalogue prices" : "Our own models carry no price yet" },
              { label: "Departments", value: String(d.rows.filter((r) => r.department !== null).length), tone: "mut" },
            ]}
          />
        )}
      </Loadable>
      <DataTable query={rows} columns={cols} />
    </Section>
  );
}
