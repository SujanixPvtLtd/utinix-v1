// AI gateway › Models & routing (/gateway/routing). Live: GET /admin/v1/gateway/routes and
// /admin/v1/models (AD-GW-02). Read-only in P0, with one route; routing rules come in P1.
import { useQuery } from "@tanstack/react-query";
import { listGatewayRoutes, listModels, when, type GatewayRoute } from "../../api/live/admin";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section, StatusChip, Text } from "../../components";

type Row = GatewayRoute & { served?: string | undefined };

const columns: Column<Row>[] = [
  { label: "Route", width: "25%", render: (r) => <RichCell text={r.name} code /> },
  { label: "Model", width: "35%", render: (r) => <RichCell text={r.alias} note={r.served} bold /> },
  { label: "Since", width: "25%", render: (r) => <RichCell text={when(r.created_at)} /> },
  { label: "Status", width: "15%", render: (r) => <StatusChip label={r.enabled ? "Serving" : "Off"} tone={r.enabled ? "ok" : "mut"} /> },
];

export default function GatewayRoutingPage() {
  const models = useQuery({ queryKey: ["admin.models"], queryFn: () => listModels() });
  const served = new Map((models.data?.items ?? []).map((m) => [m.alias, m.served_model]));
  // The served model id is a detail: the table shows the routes even if the register fails.
  const rows = useQuery({
    queryKey: ["admin.gatewayRoutes"],
    queryFn: () => listGatewayRoutes(),
    select: (d): { items: Row[]; total: number } => ({ items: d.items.map((r) => ({ ...r, served: served.get(r.alias) })), total: d.items.length }),
  });
  return (
    <Section>
      <PageHeader title="Models & routing" subtitle="Apps ask for a route, not a model. Change the model behind a route without touching any app." />
      <DataTable query={rows} columns={columns} />
      <Text muted>Routes are read-only in this release. Fallback, retry and caching rules arrive with the next phase.</Text>
    </Section>
  );
}
