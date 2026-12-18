// Monitoring & audit › System health (/monitoring/health). Live: GET /admin/v1/health (#135).
import { useQuery } from "@tanstack/react-query";
import { getReadiness, type Readiness } from "../../api/live/admin";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section, StatusChip } from "../../components";

type Row = Readiness["components"][number] & { id: string };
const names = { database: "Main database", audit_database: "Audit database" } as const;
const tones = { ok: "ok", down: "err", not_configured: "mut" } as const;
const labels = { ok: "Answering", down: "Not answering", not_configured: "Not set up" } as const;

const columns: Column<Row>[] = [
  { label: "Component", width: "60%", render: (r) => <RichCell text={names[r.name]} bold /> },
  { label: "Status", width: "40%", render: (r) => <StatusChip label={labels[r.status]} tone={tones[r.status]} /> },
];

export default function MonitoringHealthPage() {
  const query = useQuery({
    queryKey: ["admin.readiness"],
    queryFn: getReadiness,
    refetchInterval: 30_000,
    select: (d) => ({ items: d.components.map((c) => ({ ...c, id: c.name })), total: d.components.length, status: d.status, version: d.version }),
  });
  const d = query.data;
  return (
    <Section>
      <PageHeader
        title="System health"
        subtitle={d ? `Version ${d.version}. Checked every 30 seconds.` : "Checked every 30 seconds."}
        actions={d ? <StatusChip label={d.status === "ok" ? "All answering" : "Degraded"} tone={d.status === "ok" ? "ok" : "err"} /> : null}
      />
      <DataTable query={query} columns={columns} />
    </Section>
  );
}
