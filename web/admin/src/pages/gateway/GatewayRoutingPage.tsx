// AI gateway › Models & routing (/gateway/routing), on the gateway's real configuration (Conduit).
// Data: GET /admin/v1/gateway/routing and /overview (traffic share, last 24 h).
// Read only: a routing change is a policy change and needs a four-eyes ChangeRequest (I-9).
import { useQuery } from "@tanstack/react-query";
import { fetchRouting, pct, useGatewayOverview, type GatewayAlias } from "../../api/live/gateway";
import type { ListResponse } from "../../api/types/common";
import type { Column } from "../../components";
import { DataTable, KeyValues, Loadable, PageHeader, Panel, RichCell, Section, StatusChip, Text } from "../../components";

type Row = GatewayAlias & { id: string; share: number };

const cols: Column<Row>[] = [
  { label: "Route", width: "12%", render: (r) => <RichCell text={r.alias} code /> },
  { label: "Model", width: "22%", render: (r) => <RichCell text={r.model} bold note={r.outside ? "Outside provider" : r.server} /> },
  { label: "Used for", width: "26%", render: (r) => <RichCell note={r.purpose} tags={[...(r.thinking ? ["thinking"] : []), ...(r.counted_as_question ? ["counted as a question"] : [])]} /> },
  { label: "Limits", width: "20%", render: (r) => <RichCell text={`${String(r.max_output_tokens)} tokens out`} note={`first token ${String(r.first_token_timeout_s)} s · total ${String(r.total_timeout_s)} s${r.max_concurrent === null ? "" : ` · ${String(r.max_concurrent)} at once`}`} /> },
  { label: "Traffic", width: "10%", align: "right", render: (r) => <RichCell text={`${String(r.share)}%`} pct={r.share} /> },
  { label: "Price / M tokens", width: "10%", align: "right", render: (r) => <RichCell text={r.price_input_per_mtok === null ? "ours" : `₹${String(r.price_input_per_mtok)} / ₹${String(r.price_output_per_mtok ?? 0)}`} /> },
];

export default function GatewayRoutingPage() {
  const overview = useGatewayOverview(24);
  const total = overview.data?.requests ?? 0;
  const routing = useQuery({ queryKey: ["live.gateway.routing"], queryFn: fetchRouting });
  const rows = useQuery({
    queryKey: ["live.gateway.routing.rows", total],
    enabled: routing.isSuccess,
    queryFn: (): ListResponse<Row> => {
      const aliases = routing.data?.aliases ?? [];
      const used = new Map((overview.data?.by_alias ?? []).map((a) => [a.alias, a.requests]));
      return { items: aliases.map((a) => ({ ...a, id: a.alias, share: pct(used.get(a.alias) ?? 0, total) })), total: aliases.length };
    },
  });
  return (
    <Section>
      <PageHeader
        title={"Models & routing"}
        subtitle={"Apps ask for a route, not a model. The model behind a route changes without touching any app."}
        actions={<StatusChip label={"Changes need four-eyes approval"} tone="mut" />}
      />
      <DataTable query={rows} columns={cols} />
      <Loadable query={routing}>
        {(d) => (
          <Panel title={"How calls are routed"}>
            <KeyValues
              items={[
                { label: "Engine", value: d.engine === "litellm" ? "LiteLLM proxy (budgets, teams, keys)" : "Direct to our vLLM servers" },
                { label: "Route", value: d.route },
                { label: "Calls at once, all models", value: String(d.max_concurrent) },
                { label: "Outside models (Claude)", value: d.claude_enabled ? "On" : "Off" },
                ...(d.proxy
                  ? [
                      { label: "Proxy timeout", value: `${String(d.proxy.timeout_s)} s` },
                      { label: "Retries on server error", value: String(d.proxy.retries) },
                      { label: "Cool down a failing model", value: d.proxy.cooldowns ? "On" : "Off" },
                      { label: "Background health checks", value: d.proxy.background_health_checks ? "On" : "Off" },
                    ]
                  : []),
              ]}
            />
            <Text muted>{"Read only here. A change goes through a ChangeRequest that a second admin approves."}</Text>
          </Panel>
        )}
      </Loadable>
    </Section>
  );
}
