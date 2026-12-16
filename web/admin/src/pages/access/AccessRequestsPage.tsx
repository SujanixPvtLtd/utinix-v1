// Users & access › Requests (/access/requests).
// Data: access.listRequests, access.approve, access.decline.
import * as api from "../../api/endpoints/access";
import { useApiQuery } from "../../api/hooks";
import { CapabilityGate, ConfirmButton, DataTable, LoadError, Loading, PageHeader, Panel, Section } from "../../components";
import type { RequestsRow } from "../../api/types/access";
import type { Column } from "../../components";

const colsRequests: Column<RequestsRow>[] = [
  { label: "Request", width: "42%", render: (r) => <span>{r.label}</span> },
  { label: "Requested by", width: "34%", render: (r) => <span>{r.person}</span> },
  { label: "Note", width: "24%", render: (r) => <span style={{ color: "inherit" }}>{r.note}</span> },
  {
    label: "Decision",
    width: "24%",
    render: (r) => (
      <span style={{ display: "flex", gap: 1 }}>
        <CapabilityGate capability={"APPROVE_REQUEST"}>
          <ConfirmButton ep={api.decline} params={{ id: r.id }} label={"Decline"} variant="default" confirm={"Decline this request?"} />
        </CapabilityGate>
        <CapabilityGate capability={"APPROVE_REQUEST"}>
          <ConfirmButton ep={api.approve} params={{ id: r.id }} label={"Approve"} variant="primary" confirm={"Approve this request?"} />
        </CapabilityGate>
      </span>
    ),
  },
];

export default function AccessRequestsPage() {
  const qRequests = useApiQuery(api.listRequests);
  if (qRequests.isPending) return <Loading />;
  if (qRequests.isError) return <LoadError error={qRequests.error} />;
  return (
    <Section>
      <PageHeader
        title={"Requests"}
        subtitle={
          "Staff ask for access, limits or publishing here instead of by email. Every decision is recorded."
        }
      />
      <Panel>
        <DataTable query={qRequests} columns={colsRequests} />
      </Panel>
    </Section>
  );
}
