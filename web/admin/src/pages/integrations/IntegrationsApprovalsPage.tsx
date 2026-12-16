// Integrations › Approval queue (/integrations/approvals).
// Data: integrations.listApprovals, integrations.approve, integrations.reject.
import * as api from "../../api/endpoints/integrations";
import { useApiQuery } from "../../api/hooks";
import { CapabilityGate, ConfirmButton, DataTable, LoadError, Loading, PageHeader, Panel, Section } from "../../components";
import type { ApprovalsRow } from "../../api/types/integrations";
import type { Column } from "../../components";

const colsApprovals: Column<ApprovalsRow>[] = [
  { label: "Title", width: "30%", render: (r) => <span>{r.title}</span> },
  { label: "Requested by", width: "18%", render: (r) => <span>{r.requestedBy}</span> },
  { label: "Through", width: "22%", render: (r) => <span>{r.through}</span> },
  { label: "Detail", width: "30%", render: (r) => <span style={{ color: "inherit" }}>{r.detail}</span> },
  {
    label: "Decision",
    width: "18%",
    render: (r) => (
      <span style={{ display: "flex", gap: 1 }}>
        <CapabilityGate capability={"APPROVE_INTEGRATION"}>
          <ConfirmButton ep={api.reject} params={{ id: r.id }} label={"Reject"} variant="default" confirm={"Reject this item?"} />
        </CapabilityGate>
        <CapabilityGate capability={"APPROVE_INTEGRATION"}>
          <ConfirmButton ep={api.approve} params={{ id: r.id }} label={"Approve"} variant="primary" confirm={"Approve this item?"} />
        </CapabilityGate>
      </span>
    ),
  },
];

export default function IntegrationsApprovalsPage() {
  const qApprovals = useApiQuery(api.listApprovals);
  if (qApprovals.isPending) return <Loading />;
  if (qApprovals.isError) return <LoadError error={qApprovals.error} />;
  return (
    <Section>
      <PageHeader
        title={"Approval queue"}
        subtitle={
          "Writes the assistants prepared. The person who asked approves first; anything they cannot approve comes here."
        }
      />
      <Panel>
        <DataTable query={qApprovals} columns={colsApprovals} />
      </Panel>
    </Section>
  );
}
