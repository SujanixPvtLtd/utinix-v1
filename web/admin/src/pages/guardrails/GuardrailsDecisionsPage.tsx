// Guardrails › Decision log (/guardrails/decisions). Live: GET /admin/v1/guardrails/decisions (#135).
// Which rule fired, where and what it did. No content.
import { listShieldDecisions, when, type ShieldDecision } from "../../api/live/admin";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section, StatusChip, useCursorPages } from "../../components";

const stageLabel: Record<ShieldDecision["stage"], string> = {
  ingress: "Question in",
  pre_model: "Before the model",
  post_model: "Answer out",
  tool_output: "Tool result",
};
const actionTone = { mask: "pri", block: "err", flag: "warn", log: "mut" } as const;

const columns: Column<ShieldDecision>[] = [
  { label: "Time", width: "15%", render: (r) => <RichCell text={when(r.at)} /> },
  { label: "Request", width: "12%", render: (r) => <RichCell text={r.request_id.slice(0, 8)} code /> },
  { label: "Where", width: "15%", render: (r) => <RichCell text={stageLabel[r.stage]} /> },
  { label: "Rule", width: "26%", render: (r) => <RichCell text={r.rule} note={r.rule_version ?? undefined} code /> },
  { label: "Decision", width: "12%", render: (r) => <StatusChip label={r.action} tone={actionTone[r.action]} /> },
  { label: "Mode", width: "10%", render: (r) => <RichCell text={r.mode === "enforce" ? "Enforced" : r.mode === "shadow" ? "Shadow" : "Log only"} /> },
  { label: "Score", width: "10%", align: "right", render: (r) => <RichCell text={r.score == null ? "" : r.score.toFixed(2)} /> },
];

export default function GuardrailsDecisionsPage() {
  const { query, pager } = useCursorPages("admin.shieldDecisions", listShieldDecisions, (r) => r);
  return (
    <Section>
      <PageHeader title="Decision log" subtitle="Every guardrail decision with its rule, version and request ID, newest first. Kept 180 days in India." actions={pager} />
      <DataTable query={query} columns={columns} />
    </Section>
  );
}
