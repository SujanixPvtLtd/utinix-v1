// Collection › Documents (/collection/:id/documents). Live: GET /admin/v1/collections/{id}/documents (#135).
// Each document with its latest version. Titles are metadata; no document text is shown.
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { listCollections, listDocuments, when, type Document, type DocumentVersionStatus } from "../../api/live/admin";
import type { Column } from "../../components";
import { Crumbs, DataTable, PageHeader, RichCell, Section, StatusChip } from "../../components";

type Tone = "ok" | "warn" | "err" | "pri" | "mut";
const versionLabel: Record<DocumentVersionStatus, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "pri" },
  effective: { label: "In force", tone: "ok" },
  superseded: { label: "Superseded", tone: "mut" },
  withdrawn: { label: "Withdrawn", tone: "err" },
};

const columns: Column<Document>[] = [
  { label: "Document", width: "34%", render: (r) => <RichCell text={r.title} note={`Added ${when(r.created_at)}`} bold /> },
  { label: "Version", width: "9%", render: (r) => <RichCell text={r.version_no ? `v${String(r.version_no)}` : "Reading…"} /> },
  { label: "In force from", width: "15%", render: (r) => <RichCell text={when(r.effective_from)} /> },
  { label: "Pages", width: "8%", align: "right", render: (r) => <RichCell text={r.page_count ? String(r.page_count) : ""} /> },
  { label: "Approved", width: "14%", render: (r) => <RichCell note={r.approved ? "By a second person" : "Not yet"} /> },
  { label: "Status", width: "20%", render: (r) => r.status ? <StatusChip label={versionLabel[r.status].label} tone={versionLabel[r.status].tone} /> : <RichCell note="No version yet" /> },
];

export default function CollectionDocumentsPage() {
  const { id = "" } = useParams();
  const collection = useQuery({
    queryKey: ["admin.collections"],
    queryFn: () => listCollections(),
    select: (d) => d.items.find((c) => c.id === id),
  });
  const query = useQuery({
    queryKey: ["admin.documents", id],
    queryFn: () => listDocuments(id),
    select: (d) => ({ items: d.items, total: d.items.length }),
  });
  return (
    <Section>
      <Crumbs items={[{ label: "Knowledge", to: "/knowledge/collections" }]} />
      <PageHeader title={collection.data?.name ?? "Documents"} subtitle={collection.data?.description ?? "Every document in this collection, with its latest version."} />
      <DataTable query={query} columns={columns} />
    </Section>
  );
}
