// One assistant › Connectors (/assistant/:id/tools): the connectors given to this assistant and which
// of their tools it may use. Everyone who can use the assistant can use these tools inside it, each
// call running as the person asking. Giving and changing uses the same dialog as everywhere else.
// Data: connectors.listGrants, connectors.setGrant, connectors.removeGrant, connectors.getGiveOptions.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useState } from "react";
import * as api from "../../api/endpoints/connectors";
import { useApiQuery } from "../../api/hooks";
import { Callout, Heading, Icon, Loadable, NavButton, NavLink, RowTable, Text } from "../../components";
import { GiveDialog, GrantChips, RemoveGrant } from "../integrations/connectorParts";

export function AssistantConnectors({ id, name }: { id: string; name: string }) {
  const to = `assistant:${id}`;
  const q = useApiQuery(api.listGrants, undefined, { to });
  const [giving, setGiving] = useState<{ connectorId?: string; title: string; ok?: string } | null>(null);
  return (
    <>
      <Heading aside={<Button variant="contained" startIcon={<Icon name="plus" fontSize="small" />} onClick={() => { setGiving({ title: `Add a connector to ${name}`, ok: "Add" }); }}>Add connector</Button>}>Connectors this assistant can use</Heading>
      <Text muted>Everyone who can use {name} can use these tools inside it. Every call runs as the person asking, with their own permissions, and is recorded.</Text>
      <Loadable query={q}>
        {(v) => (
          <RowTable
            rows={v.items.map((g) => ({ ...g, id: g.connector.id }))}
            empty="No connectors. The assistant only answers from its knowledge."
            columns={[
              { label: "Connector", width: "24%", render: (g) => <NavLink to={`/integrations/c/${g.connector.id}`}>{g.connector.name}</NavLink> },
              { label: "Tools", width: "44%", render: (g) => <GrantChips g={g} /> },
              { label: "Runs as", width: "16%", render: (g) => <Text muted>{g.connector.identity === "user" ? "The person’s own sign-in" : "Shared account"}</Text> },
              { label: "", width: "16%", align: "right", render: (g) => <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}><Button size="small" onClick={() => { setGiving({ connectorId: g.connector.id, title: `Change ${g.connector.name} for ${name}`, ok: "Save" }); }}>Change</Button><RemoveGrant to={to} connectorId={g.connector.id} connector={g.connector.name} label={name} people={false} /></Box> },
            ]}
          />
        )}
      </Loadable>
      <Callout>Which tools exist, whether they ask the person first and their daily limits are set once per tool by IT on the connector’s page. Writes always wait for the person to confirm.</Callout>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        <NavButton to="/integrations/installed" label="All connectors" icon="plug" />
        <NavButton to="/integrations/approvals" label="Writes waiting for approval" icon="clock" />
      </Box>
      {giving ? <GiveDialog to={to} {...giving} onClose={() => { setGiving(null); }} /> : null}
    </>
  );
}
