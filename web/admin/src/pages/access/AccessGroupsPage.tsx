// Users & access › Groups (/access/groups). Live: GET /admin/v1/groups (#135).
// Group names and member counts only, never the members. Groups decide which collections a
// person's questions are searched in (I-5).
import { useQuery } from "@tanstack/react-query";
import { listGroups, type Group } from "../../api/live/admin";
import type { Column } from "../../components";
import { DataTable, PageHeader, RichCell, Section } from "../../components";

const columns: Column<Group>[] = [
  { label: "Group", width: "50%", render: (r) => <RichCell text={r.name} bold /> },
  { label: "Source", width: "30%", render: (r) => <RichCell text={r.source === "idp" ? "Directory (sign-in)" : "Made in Utinix"} /> },
  { label: "Members", width: "20%", align: "right", render: (r) => <RichCell text={String(r.member_count)} /> },
];

export default function AccessGroupsPage() {
  const query = useQuery({
    queryKey: ["admin.groups"],
    queryFn: () => listGroups(),
    select: (d) => ({ items: d.items, total: d.items.length }),
  });
  return (
    <Section>
      <PageHeader title="Groups" subtitle="Directory groups decide which collections people can ask about." />
      <DataTable query={query} columns={columns} />
    </Section>
  );
}
