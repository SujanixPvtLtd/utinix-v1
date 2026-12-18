// Models & GPUs › Model register (/models/catalog). Live: GET /admin/v1/models (AD-MD-01).
// Read-only in P0: Forge's worker registers models; adding one for review comes with AD-MD-02.
import { useQuery } from "@tanstack/react-query";
import { listModels, when, type Model, type ModelKind } from "../../api/live/admin";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section, StatusChip } from "../../components";

const kinds: Record<ModelKind, string> = {
  reason: "Answers", embed: "Search (embeddings)", rerank: "Search (re-ranking)", guard: "Guardrails", ocr: "Reading scans",
};
const tones = { active: "ok", candidate: "warn", retired: "mut" } as const;
const statuses = { active: "Active", candidate: "In review", retired: "Retired" } as const;

const columns: Column<Model>[] = [
  { label: "Model", width: "22%", render: (r) => <RichCell text={r.alias} note={r.served_model} bold /> },
  { label: "Used for", width: "18%", render: (r) => <RichCell text={kinds[r.kind]} /> },
  { label: "Licence", width: "14%", render: (r) => <RichCell text={r.licence ?? "Not recorded"} /> },
  { label: "Checksum", width: "18%", render: (r) => <RichCell text={r.digest ? `${r.digest.slice(7, 19)}…` : "Not recorded"} code={Boolean(r.digest)} /> },
  { label: "Changed", width: "16%", render: (r) => <RichCell text={when(r.updated_at)} /> },
  { label: "Status", width: "12%", render: (r) => <StatusChip label={statuses[r.status]} tone={tones[r.status]} /> },
];

export default function ModelsCatalogPage() {
  const query = useQuery({ queryKey: ["admin.models"], queryFn: () => listModels(), select: (d) => ({ items: d.items, total: d.items.length }) });
  return (
    <Section>
      <PageHeader
        title="Model register"
        subtitle="Every model the platform may serve, with its licence, version and checksum. Models are registered from the signed packages on your internal mirror."
      />
      <DataTable query={query} columns={columns} />
    </Section>
  );
}
