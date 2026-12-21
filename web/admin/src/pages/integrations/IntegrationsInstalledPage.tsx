// Integrations › Installed (/integrations/installed): connectors with health, identity and writes.
// A row opens the connector: renew an expired token, test, disable or enable.
// Data: integrations.listInstalled, integrations.getConnector, integrations.connectorAction.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useState } from "react";
import * as api from "../../api/endpoints/integrations";
import { useApiQuery, useApiSend } from "../../api/hooks";
import { Callout, Heading, KeyValues, Loadable, NavButton, PageHeader, RowTable, Section, SidePanel, StatGrid, StatusChip, Text } from "../../components";
import { Initials, Kinds } from "./integrationParts";

function ConnectorPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useApiQuery(api.getConnector, { connectorId: id });
  const send = useApiSend(api.connectorAction);
  const act = (action: "renew" | "test" | "disable" | "enable") => { send.send({ action }, { params: { connectorId: id }, done: (r) => r.message }); };
  const c = q.data?.row;
  return (
    <SidePanel
      open
      onClose={onClose}
      title={c?.name ?? "Connector"}
      sub={c?.category}
      icon={c ? <Initials name={c.name} size={40} /> : undefined}
      footer={c ? (
        <>
          {c.health === "Token expired" ? <Button variant="contained" onClick={() => { act("renew"); }}>Renew token</Button> : <Button variant="outlined" disabled={c.health === "Disabled"} onClick={() => { act("test"); }}>Test connection</Button>}
          <Box sx={{ flex: 1 }} />
          {c.health === "Disabled" ? <Button onClick={() => { act("enable"); }}>Enable</Button> : <Button color="error" onClick={() => { act("disable"); }}>Disable</Button>}
        </>
      ) : undefined}
    >
      <Loadable query={q}>
        {(d) => (
          <>
            <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}><StatusChip label={d.row.health} /><Text muted>Sync: {d.row.sync}</Text></Box>
            {d.problem ? <Callout severity="error">{d.problem}</Callout> : null}
            <KeyValues items={d.details} />
            <Heading>Available to</Heading>
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>{d.availableTo.map((g) => <StatusChip key={g} label={g} tone="sec" />)}</Box>
          </>
        )}
      </Loadable>
    </SidePanel>
  );
}

export default function IntegrationsInstalledPage() {
  const q = useApiQuery(api.listInstalled);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Section>
      <PageHeader title="Installed connectors" subtitle="Each runs inside your network, carries each person’s own permissions, reads before it writes, and waits for approval on every change." actions={<NavButton to="/integrations/catalog" label="Add connector" icon="plus" variant="primary" />} />
      <Loadable query={q}>
        {(d) => (
          <>
            <StatGrid stats={d.stats} />
            <RowTable
              rows={d.items}
              onRowClick={(c) => { setOpen(c.id); }}
              rowLabel={(c) => `Open ${c.name}`}
              columns={[
                { label: "Connector", width: "24%", render: (c) => <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}><Initials name={c.name} /><b style={{ fontSize: 13 }}>{c.name}</b></Box> },
                { label: "Category", width: "16%", render: (c) => <Text muted>{c.category}</Text> },
                { label: "Kinds", width: "16%", render: (c) => <Kinds kinds={c.kinds} /> },
                { label: "Sync", width: "10%", render: (c) => <Text>{c.sync}</Text> },
                { label: "Runs as", width: "16%", render: (c) => <Text>{c.runsAs}</Text> },
                { label: "Writes", width: "8%", render: (c) => (c.writes === "Approval" ? <StatusChip label="Approval" tone="warn" /> : <Text muted>—</Text>) },
                { label: "Health", width: "10%", render: (c) => <StatusChip label={c.health} /> },
              ]}
            />
          </>
        )}
      </Loadable>
      {open ? <ConnectorPanel id={open} onClose={() => { setOpen(null); }} /> : null}
    </Section>
  );
}
