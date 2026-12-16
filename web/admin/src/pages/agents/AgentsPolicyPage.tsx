// Agents › Autonomy policy (/agents/policy).
// Data: agents.getPolicySummary, agents.updatePolicySettings, agents.listPolicy, agents.listHighestLevelPerDepartment, agents.updateHighestLevelPerDepartment, agents.savePolicy.
// Generated from the utinix-admin mockup; edit freely, it is not regenerated.
import * as api from "../../api/endpoints/agents";
import { useApiQuery } from "../../api/hooks";
import type { HighestLevelPerDepartmentRow, PolicyRow } from "../../api/types/agents";
import type { Column } from "../../components";
import {
  Columns,
  DataTable,
  Heading,
  ItemList,
  Loadable,
  PageHeader,
  Panel,
  RichCell,
  Section,
  SettingInput,
  SettingRow,
  Text,
} from "../../components";

const colsPolicy: Column<PolicyRow>[] = [
  { label: "Level", width: "22%", render: (r) => <RichCell status={r.level} /> },
  { label: "What the agent may do", width: "48%", render: (r) => <RichCell text={r.agentMayDo} /> },
  { label: "Before an agent reaches it", width: "30%", render: (r) => <RichCell text={r.beforeAgentReaches} /> },
];

const colsHighestLevelPerDepartment: Column<HighestLevelPerDepartmentRow>[] = [
  { label: "Department", width: "28%", render: (r) => <RichCell text={r.department} /> },
  { label: "L1", align: "right", render: (r) => <RichCell status={r.l1 ? "On" : "Off"} /> },
  { label: "L2", align: "right", render: (r) => <RichCell status={r.l2 ? "On" : "Off"} /> },
  { label: "L3", align: "right", render: (r) => <RichCell status={r.l3 ? "On" : "Off"} /> },
  { label: "L4", align: "right", render: (r) => <RichCell status={r.l4 ? "On" : "Off"} /> },
];

export default function AgentsPolicyPage() {
  const summary = useApiQuery(api.getPolicySummary);
  const qPolicy = useApiQuery(api.listPolicy);
  const qHighestLevelPerDepartment = useApiQuery(api.listHighestLevelPerDepartment);
  return (
    <Section>
      <Loadable query={summary}>
        {(d) => (
          <>
            <PageHeader
              title={"Autonomy policy"}
              subtitle={
                "How far agents may act on their own, per department. Owners can choose a lower level; higher levels need IT approval and a clean test record."
              }
              actions={
                <>
                  {/* Save policy is read-only until the four-eyes ChangeRequest flow exists (I-9). */}
                </>
              }
            />
            <DataTable query={qPolicy} columns={colsPolicy} />
            <Heading>{"Highest level per department"}</Heading>
            <DataTable query={qHighestLevelPerDepartment} columns={colsHighestLevelPerDepartment} />
            <Columns cols={2}>
              <Panel title={"Default limits per run"}>
                <SettingRow label={"Steps"} note={"Run stops when reached. Read-only until the ChangeRequest flow exists."}>
                  <SettingInput ep={api.updatePolicySettings} field="steps" value={d.settings.steps} label={"Steps"} disabled />
                </SettingRow>
                <SettingRow label={"Time"} note={"Minutes of work. Read-only until the ChangeRequest flow exists."}>
                  <SettingInput ep={api.updatePolicySettings} field="time" value={d.settings.time} label={"Time"} disabled />
                </SettingRow>
                <SettingRow label={"Model cost"} note={"₹ per run, from the department budget. Read-only until the ChangeRequest flow exists."}>
                  <SettingInput
                    ep={api.updatePolicySettings}
                    field="modelCost"
                    value={d.settings.modelCost}
                    label={"Model cost"}
                    disabled
                  />
                </SettingRow>
                <SettingRow label={"Records changed"} note={"Above this, a second approver is needed. Read-only until the ChangeRequest flow exists."}>
                  <SettingInput
                    ep={api.updatePolicySettings}
                    field="recordsChanged"
                    value={d.settings.recordsChanged}
                    label={"Records changed"}
                    disabled
                  />
                </SettingRow>
              </Panel>
              <Panel title={"Never allowed, at any level"}>
                <ItemList items={d.neverAllowedAnyLevel} />
                <Text muted>
                  {"Locked by the platform. Changing this list needs two security admins and a new release."}
                </Text>
              </Panel>
            </Columns>
          </>
        )}
      </Loadable>
    </Section>
  );
}
