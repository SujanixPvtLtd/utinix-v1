// Connectors in people's own chats, as seen from Users & access: a group's connectors (on the group
// panel) and one person's connectors with where each comes from (on the person's Access tab).
// Data: connectors.listGrants, connectors.getPersonConnectors, and the shared give dialog.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useState } from "react";
import * as api from "../../api/endpoints/connectors";
import { useApiQuery } from "../../api/hooks";
import { Heading, Icon, Label, Loadable, NavLink, RowTable, Text } from "../../components";
import { GiveDialog, GrantChips, RemoveGrant } from "../integrations/connectorParts";

/** A group's connectors for its members' own chats, plus what every member already gets from All staff. */
export function GroupConnectors({ group }: { group: string }) {
  const to = `group:${group}`;
  const q = useApiQuery(api.listGrants, undefined, { to });
  const [giving, setGiving] = useState<{ connectorId?: string; title: string; ok?: string } | null>(null);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      <Box sx={{ display: "flex", alignItems: "center" }}>
        <Box sx={{ flex: 1 }}><Label>Connectors in members’ own chats</Label></Box>
        <Button size="small" startIcon={<Icon name="plus" fontSize="small" />} onClick={() => { setGiving({ title: `Give a connector to ${group}` }); }}>Give connector</Button>
      </Box>
      <Loadable query={q}>
        {(v) => (
          <>
            {v.items.map((g) => (
              <Box key={g.connector.id} sx={{ display: "flex", gap: 1, alignItems: "center", borderBottom: 1, borderColor: "divider", py: 0.5 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}><NavLink to={`/integrations/c/${g.connector.id}/access`}>{g.connector.name}</NavLink><Box sx={{ mt: 0.5 }}><GrantChips g={g} /></Box></Box>
                <Button size="small" onClick={() => { setGiving({ connectorId: g.connector.id, title: `Change ${g.connector.name} for ${group}`, ok: "Save" }); }}>Change</Button>
                <RemoveGrant to={to} connectorId={g.connector.id} connector={g.connector.name} label={group} people />
              </Box>
            ))}
            {v.items.length ? null : <Text muted>None given to this group directly.</Text>}
            {v.fromAllStaff.length ? <Text muted>Every member also has {v.fromAllStaff.join(", ")} from All staff.</Text> : null}
          </>
        )}
      </Loadable>
      <Text muted>Connectors inside assistants come with the assistant. Each call runs with the person’s own permissions.</Text>
      {giving ? <GiveDialog to={to} {...giving} onClose={() => { setGiving(null); }} /> : null}
    </Box>
  );
}

/** One person's connectors: in their own chats (and why), and inside the assistants they can use. */
export function PersonConnectorsSection({ userId, name }: { userId: string; name: string }) {
  const q = useApiQuery(api.getPersonConnectors, { userId });
  const [giving, setGiving] = useState(false);
  const first = name.split(" ")[0] ?? name;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
      <Heading level={3} aside={<Button size="small" startIcon={<Icon name="plus" fontSize="small" />} onClick={() => { setGiving(true); }}>Give {first} a connector</Button>}>Connectors and tools</Heading>
      <Loadable query={q}>
        {(v) => (
          <>
            <Text muted>In {first}’s own chats</Text>
            <RowTable
              rows={v.own.map((o) => ({ ...o, id: o.connector }))}
              empty="None. Give one here, or to a group they are in."
              columns={[
                { label: "Connector", width: "26%", render: (o) => <b style={{ fontSize: 13 }}>{o.connector}</b> },
                { label: "Tools", width: "44%", render: (o) => <Text>{o.tools.join(", ")}</Text> },
                { label: "Because of", width: "30%", render: (o) => <Text muted>{o.via.join(" · ")}</Text> },
              ]}
            />
            {v.direct.length ? (
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
                Given to {first} directly:
                {v.direct.map((d) => <Box key={d.connectorId} component="span" sx={{ display: "inline-flex", alignItems: "center" }}>{d.connector}<RemoveGrant to={`user:${userId}`} connectorId={d.connectorId} connector={d.connector} label={name} people /></Box>)}
              </Box>
            ) : null}
            <Text muted>Inside the assistants {first} can use</Text>
            <RowTable
              rows={v.inAssistants.map((a) => ({ ...a, id: a.assistantId }))}
              empty="None of their assistants has connectors."
              columns={[
                { label: "Assistant", width: "30%", render: (a) => <NavLink to={`/assistant/${a.assistantId}/tools`}>{a.assistant}</NavLink> },
                { label: "Connectors", width: "70%", render: (a) => <Text>{a.connectors}</Text> },
              ]}
            />
          </>
        )}
      </Loadable>
      {giving ? <GiveDialog to={`user:${userId}`} title={`Give ${name} a connector`} onClose={() => { setGiving(false); }} /> : null}
    </Box>
  );
}
