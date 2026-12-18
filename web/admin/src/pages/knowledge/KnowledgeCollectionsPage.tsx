// Knowledge › Collections (/knowledge/collections). Live: GET /admin/v1/collections (#135).
// Metadata only. Who may ask about a collection is its audience: the groups whose members may
// retrieve from it (I-5). Creating a collection is not in the contract yet, so it is not offered.
import { useQuery } from "@tanstack/react-query";
import { listCollections, type Collection } from "../../api/live/admin";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section, StatusChip } from "../../components";

type Row = Collection & { id: string };

const columns: Column<Row>[] = [
  { label: "Collection", width: "30%", render: (r) => <RichCell text={r.name} note={r.description ?? undefined} to={`/collection/${r.id}/documents`} bold /> },
  { label: "Who may ask", width: "30%", render: (r) => r.default_audience.length ? <RichCell tags={r.default_audience} /> : <RichCell note="No group yet: nobody can ask" /> },
  { label: "Docs", width: "10%", align: "right", render: (r) => <RichCell text={String(r.document_count)} /> },
  { label: "Privacy", width: "12%", render: (r) => <RichCell text={r.privacy_class} code /> },
  { label: "Status", width: "18%", render: (r) => <StatusChip label={r.status === "active" ? "Active" : "Archived"} tone={r.status === "active" ? "ok" : "mut"} /> },
];

export default function KnowledgeCollectionsPage() {
  const query = useQuery({
    queryKey: ["admin.collections"],
    queryFn: () => listCollections(),
    select: (d) => ({ items: d.items, total: d.items.length }),
  });
  return (
    <Section>
      <PageHeader
        title="Collections"
        subtitle="Your organisation’s memory, one collection per department. Each answer is searched only in collections the person’s groups may read."
      />
      <DataTable query={query} columns={columns} />
    </Section>
  );
}
