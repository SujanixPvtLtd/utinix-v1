// Agents › Tool permissions (/agents/tools).
// What an agent may do in each connected system, at each autonomy level.
// Data: agents.getToolPermissions.
import * as api from "../../api/endpoints/agents";
import { useApiQuery } from "../../api/hooks";
import { Callout, Loadable, NavLink, PageHeader, RowTable, Section, StatusChip } from "../../components";

const cell = (v: string) => <StatusChip label={v} tone={/Blocked|No route/.test(v) ? "err" : /Approve|approval|Draft/.test(v) ? "warn" : v === "—" ? "mut" : "ok"} />;

export default function AgentsToolsPage() {
  const q = useApiQuery(api.getToolPermissions);
  return (
    <Section>
      <PageHeader title="Tool permissions" subtitle="What an agent may do in each connected system, at each autonomy level. The tighter of this table and the person’s own access always applies." />
      <Loadable query={q}>
        {(v) => (
          <RowTable
            rows={v.rows.map((r) => ({ ...r, id: r.system }))}
            columns={[
              { label: "System", width: "22%", render: (r) => <b>{r.system}</b> },
              ...v.levels.map((label, i) => ({ label, width: i === 2 ? "22%" : i === 1 ? "19%" : i === 3 ? "20%" : "17%", render: (r: { levels: string[] }) => cell(r.levels[i] ?? "—") })),
            ]}
          />
        )}
      </Loadable>
      <Callout>Tools come from <NavLink to="/integrations/installed">installed connectors</NavLink>. A new connector is blocked for agents until a security admin sets its row here.</Callout>
    </Section>
  );
}
