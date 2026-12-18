// Monitoring & audit › Audit log (/monitoring/audit). Live: GET /admin/v1/audit/events (#135).
// Read from the separate audit database through its read-only login. Actors are pseudonyms (I-1).
import { listAuditEvents, when, type AuditEvent } from "../../api/live/admin";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section, StatusChip, useCursorPages } from "../../components";

const outcomeTone = { success: "ok", denied: "warn", failure: "err" } as const;

const columns: Column<AuditEvent>[] = [
  { label: "Time", width: "15%", render: (r) => <RichCell text={when(r.at)} /> },
  { label: "Actor", width: "18%", render: (r) => <RichCell text={r.actor_kind === "user" ? `Person ${(r.actor_hmac ?? "").slice(0, 8)}` : r.actor_kind} code={r.actor_kind === "user"} /> },
  { label: "Event", width: "22%", render: (r) => <RichCell text={r.action} code /> },
  { label: "Target", width: "25%", render: (r) => <RichCell text={r.object_type} note={r.object_id ?? undefined} /> },
  { label: "Outcome", width: "20%", render: (r) => <StatusChip label={r.outcome} tone={outcomeTone[r.outcome]} /> },
];

export default function MonitoringAuditPage() {
  const { query, pager } = useCursorPages("admin.auditEvents", listAuditEvents, (r) => r);
  return (
    <Section>
      <PageHeader title="Audit log" subtitle="Every sign-in, admin change, tool call and decision, newest first. Kept 180 days in India." actions={pager} />
      <DataTable query={query} columns={columns} />
    </Section>
  );
}
