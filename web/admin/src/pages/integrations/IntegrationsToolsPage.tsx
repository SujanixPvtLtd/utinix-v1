// Integrations › Tool library (/integrations/tools).
// The operations assistants may use in each connected system, with the widest limits IT allows.
// Owners' requests wait here; a row opens a side panel to change status and limits.
// Data: integrations.getToolLibrary, createLibraryTool, updateLibraryTool, decideToolRequest.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { Link as RouterLink } from "react-router";
import * as api from "../../api/endpoints/integrations";
import { useApiQuery, useApiSend } from "../../api/hooks";
import type { LibraryTool, ToolLibraryView, ToolRequest } from "../../api/types/assistants";
import type { Column } from "../../components";
import { Callout, Crumbs, Hint, Icon, IconBox, KeyValues, Loadable, Modal, PageHeader, RowTable, SegmentFilter, Section, SidePanel, StatGrid, StatusChip, Text, ToggleChip } from "../../components";

const kindChip = (k: string) => <StatusChip label={k} tone={k === "Write" ? "warn" : "mut"} />;
const statusChip = (s: string) => <StatusChip label={s} tone={s === "Allowed" ? "ok" : s === "Blocked" ? "err" : "warn"} />;
const nameSys = (name: string, sys: string) => <Box><b>{name}</b><Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>{sys}</Box></Box>;

function EditTool({ v, t, onClose }: { v: ToolLibraryView; t: LibraryTool; onClose: () => void }) {
  const [f, setF] = useState({ status: t.status, scope: t.scope, approval: t.approval, limit: t.limit, masked: t.masked });
  const send = useApiSend(api.updateLibraryTool);
  return (
    <SidePanel
      open
      onClose={onClose}
      title={t.name}
      sub={`${t.system} · ${t.kind}`}
      icon={<IconBox icon="sliders" />}
      footer={<><Button onClick={onClose}>Close</Button><Box sx={{ flex: 1 }} /><Button variant="contained" loading={send.pending} onClick={() => { send.send(f, { params: { toolId: t.id }, done: (r) => r.message, then: onClose }); }}>Save</Button></>}
    >
      <Box sx={{ fontSize: 14 }}>{t.does}</Box>
      <KeyValues items={[{ label: "Data it returns", value: t.sees }, { label: "Runs as", value: "The person asking" }, { label: "Used by", value: t.usedBy.length ? t.usedBy.join(", ") : "No assistant yet" }]} />
      <TextField select label="Status" value={f.status} onChange={(e) => { setF({ ...f, status: e.target.value as LibraryTool["status"] }); }} helperText="Allowed: owners can add it. On request: an admin approves each assistant. Blocked: no assistant can use it.">
        {["Allowed", "On request", "Blocked"].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
      </TextField>
      <TextField select label="Most it may see" value={f.scope} onChange={(e) => { setF({ ...f, scope: e.target.value }); }} helperText="Assistants can narrow this, never widen it.">
        {v.scopes.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
      </TextField>
      <TextField select label="Approval before it runs" value={f.approval} onChange={(e) => { setF({ ...f, approval: e.target.value }); }} helperText={t.kind === "Write" ? "Writes always need the person’s approval." : "Reads normally need none."}>
        {v.approvals.filter((p) => t.kind === "Read" || p !== "None").map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
      </TextField>
      <TextField type="number" label="Calls per chat (most)" value={f.limit} onChange={(e) => { setF({ ...f, limit: Number(e.target.value) || 1 }); }} slotProps={{ htmlInput: { min: 1, max: 100 } }} />
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
        <Typography sx={{ fontSize: 12, fontWeight: 600, color: "text.secondary" }}>Hide these fields from the answer</Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
          {v.masks.map((m) => {
            const on = f.masked.includes(m);
            return <ToggleChip key={m} on={on} onClick={() => { setF({ ...f, masked: on ? f.masked.filter((x) => x !== m) : [...f.masked, m] }); }}>{m}</ToggleChip>;
          })}
        </Box>
        <Hint>Masked before the model sees the data.</Hint>
      </Box>
    </SidePanel>
  );
}

function NewTool({ v, onClose }: { v: ToolLibraryView; onClose: () => void }) {
  const [f, setF] = useState({ connector: v.connectors[0] ?? "", name: "", kind: "Read" as "Read" | "Write" });
  const send = useApiSend(api.createLibraryTool);
  return (
    <Modal open onClose={onClose} title="Add a tool" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" loading={send.pending} onClick={() => { send.send(f, { done: (r) => r.message, then: onClose }); }}>Add</Button></>}>
      <TextField select label="Connector" value={f.connector} onChange={(e) => { setF({ ...f, connector: e.target.value }); }}>{v.connectors.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}</TextField>
      <TextField label="Operation" placeholder="e.g. Read feeder outage history" value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); }} />
      <TextField select label="Kind" value={f.kind} onChange={(e) => { setF({ ...f, kind: e.target.value === "Write" ? "Write" : "Read" }); }}>{["Read", "Write"].map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}</TextField>
      <Hint>New tools start as “On request” with the narrowest limits. A security admin widens them.</Hint>
    </Modal>
  );
}

function Library({ v }: { v: ToolLibraryView }) {
  const decide = useApiSend(api.decideToolRequest);
  const [status, setStatus] = useState("All");
  const [sys, setSys] = useState("All systems");
  const [open, setOpen] = useState<string | null>(null);
  const rows = v.items.filter((t) => (status === "All" || t.status === status || (status === "Write" && t.kind === "Write")) && (sys === "All systems" || t.system === sys));
  const tool = v.items.find((t) => t.id === open);
  const reqCols: Column<ToolRequest & { id: string }>[] = [
    { label: "Tool", width: "24%", render: (r) => nameSys(r.tool, r.system) },
    { label: "For assistant", width: "20%", render: (r) => r.assistant },
    { label: "Asked by", width: "14%", render: (r) => <Text>{r.by} · {r.when}</Text> },
    { label: "Why", width: "26%", render: (r) => <Text muted>{r.why}</Text> },
    {
      label: "", width: "16%", align: "right",
      render: (r) => (
        <Box sx={{ display: "flex", gap: 0.75, justifyContent: "flex-end" }}>
          <Button size="small" variant="contained" onClick={() => { decide.send({ approve: true }, { params: { index: String(r.index) }, done: (x) => x.message }); }}>Approve</Button>
          <Button size="small" onClick={() => { decide.send({ approve: false }, { params: { index: String(r.index) }, done: (x) => x.message }); }}>Decline</Button>
        </Box>
      ),
    },
  ];
  const cols: Column<LibraryTool>[] = [
    { label: "Tool", width: "26%", render: (t) => nameSys(t.name, t.system) },
    { label: "Kind", width: "7%", render: (t) => kindChip(t.kind) },
    { label: "Most it may see", width: "15%", render: (t) => <Text>{t.scope}</Text> },
    { label: "Approval", width: "16%", render: (t) => <Text>{t.approval}</Text> },
    { label: "Max per chat", width: "9%", align: "right", render: (t) => t.limit },
    { label: "Used by", width: "14%", render: (t) => <Text muted>{t.usedBy.length ? `${String(t.usedBy.length)} assistant${t.usedBy.length > 1 ? "s" : ""}` : "—"}</Text> },
    { label: "Status", width: "13%", render: (t) => statusChip(t.status) },
  ];
  return (
    <>
      <StatGrid stats={v.stats} />
      {v.requests.length ? (
        <>
          <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>Requests from assistant owners</Typography>
          <RowTable rows={v.requests.map((r) => ({ ...r, id: String(r.index) }))} columns={reqCols} />
        </>
      ) : null}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center" }}>
        <SegmentFilter label="Status" options={["All", "Allowed", "On request", "Blocked", "Write"]} value={status} onChange={setStatus} />
        <TextField select size="small" value={sys} onChange={(e) => { setSys(e.target.value); }} slotProps={{ htmlInput: { "aria-label": "System" } }} sx={{ minWidth: 170 }}>
          {["All systems", ...v.systems].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
      </Box>
      <RowTable rows={rows} columns={cols} onRowClick={(t) => { setOpen(t.id); }} rowLabel={(t) => `Edit ${t.name}`} />
      <Callout>
        Tools come from <Link component={RouterLink} to="/integrations/installed">installed connectors</Link>. A new connector adds no tools until a security admin defines them here. Agents have their own, stricter table in <Link component={RouterLink} to="/agents/tools">Agents → Tool permissions</Link>.
      </Callout>
      {tool ? <EditTool key={tool.id} v={v} t={tool} onClose={() => { setOpen(null); }} /> : null}
    </>
  );
}

export default function IntegrationsToolsPage() {
  const q = useApiQuery(api.getToolLibrary);
  const [adding, setAdding] = useState(false);
  return (
    <Section>
      <Crumbs items={[{ label: "Integrations", to: "/integrations/installed" }]} />
      <PageHeader
        title="Tool library"
        subtitle="The operations assistants may use in each connected system. An assistant gets single operations, never a whole system, and never more than this table allows."
        actions={<Button startIcon={<Icon name="plus" fontSize="small" />} disabled={!q.data} onClick={() => { setAdding(true); }}>Add a tool</Button>}
      />
      <Loadable query={q}>{(v) => <><Library v={v} />{adding ? <NewTool v={v} onClose={() => { setAdding(false); }} /> : null}</>}</Loadable>
    </Section>
  );
}
