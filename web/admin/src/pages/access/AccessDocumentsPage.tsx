// Users & access › Document permissions (/access/documents).
// Which groups can search each collection, by collection or by group, filtered by department.
// A collection opens a side panel to set its template, all staff, groups and (confidential
// collections only) named people; a group opens the group panel.
// Data: access.getDocumentPermissions, access.updateCollectionAccess, access.syncPermissions.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import * as api from "../../api/endpoints/access";
import { useApiQuery, useApiSend } from "../../api/hooks";
import type { CollectionAccess, DocumentPermissionsView } from "../../api/types/access";
import type { Column } from "../../components";
import {
  Callout,
  CheckRow,
  FilterField,
  Icon,
  IconBox,
  Label,
  Loadable,
  PageHeader,
  RowTable,
  Section,
  SegmentFilter,
  SidePanel,
  StatGrid,
  StatusChip,
  Text,
} from "../../components";
import { GroupPanel } from "./GroupPanel";

const ALL = "All departments";
const CONF = "Confidential files";
const n = (v: number) => v.toLocaleString("en-IN");
type GroupRow = DocumentPermissionsView["groups"][number];

/** All staff, or how many groups (and named people) from which departments. */
function Who({ c }: { c: CollectionAccess }) {
  if (c.allStaff) return <StatusChip label="All staff" tone="ok" />;
  const d = c.departments;
  return (
    <Box>
      <Text>{c.groups.length} group{c.groups.length === 1 ? "" : "s"}{c.named.length ? ` + ${String(c.named.length)} named` : ""}</Text>
      <Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>{d.slice(0, 3).join(", ")}{d.length > 3 ? ` +${String(d.length - 3)} more` : ""}</Box>
    </Box>
  );
}

function CollectionPanel({ c, view, onClose }: { c: CollectionAccess; view: DocumentPermissionsView; onClose: () => void }) {
  const [tpl, setTpl] = useState(c.template);
  const [all, setAll] = useState(c.allStaff);
  const [groups, setGroups] = useState(() => new Set(c.groups));
  const [named, setNamed] = useState(c.named);
  const [pick, setPick] = useState(view.people[0]?.id ?? "");
  const [filter, setFilter] = useState("");
  const save = useApiSend(api.updateCollectionAccess);
  const conf = tpl === CONF;
  const f = filter.trim().toLowerCase();
  const byDept = new Map<string, GroupRow[]>();
  for (const g of view.groups) byDept.set(g.department, [...(byDept.get(g.department) ?? []), g]);
  const name = (id: string) => view.people.find((p) => p.id === id)?.name ?? id;

  const submit = () => {
    const gs = [...groups];
    const keepNamed = conf ? named : [];
    const allStaff = !conf && all;
    const summary = allStaff ? "all staff" : `${String(gs.length)} group${gs.length === 1 ? "" : "s"}${keepNamed.length ? ` + ${String(keepNamed.length)} named` : ""}`;
    save.send({ template: tpl, allStaff, groups: gs, named: keepNamed }, { params: { collectionId: c.id }, done: () => `${c.name}: ${summary} · recorded in audit log`, then: onClose });
  };

  return (
    <SidePanel
      open
      onClose={onClose}
      title={c.name}
      sub={`${n(c.documents)} documents · owner ${c.owner} · rules also from ${c.rulesFrom}`}
      icon={<IconBox icon="lock" />}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" loading={save.pending} onClick={submit}>Save</Button></>}
    >
      <TextField select label="Access template" value={tpl} onChange={(e) => { setTpl(e.target.value); if (e.target.value === CONF) setAll(false); }}>
        {view.templates.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
      </TextField>
      <FormControlLabel control={<Checkbox size="small" checked={all} disabled={conf} onChange={(e) => { setAll(e.target.checked); }} />} label="All staff can search this collection" sx={{ "& .MuiFormControlLabel-label": { fontSize: 13 } }} />
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
        <Label>Groups that can search it</Label>
        <FilterField value={filter} onChange={setFilter} placeholder="Filter groups or departments" />
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {[...byDept].map(([d, gs]) => {
            const shown = gs.filter((g) => !f || `${g.name} ${d}`.toLowerCase().includes(f));
            return shown.length ? (
              <Box key={d}>
                <Label>{d}</Label>
                {shown.map((g) => (
                  <CheckRow key={g.id} checked={groups.has(g.name)} onChange={(on) => { setGroups((cur) => { const s = new Set(cur); if (on) s.add(g.name); else s.delete(g.name); return s; }); }}>
                    {g.name} <Box component="span" sx={{ color: "text.disabled" }}>({n(g.members)})</Box>
                  </CheckRow>
                ))}
              </Box>
            ) : null;
          })}
        </Box>
      </Box>
      {conf ? (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
          <Label>Named people</Label>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {named.length ? named.map((id) => <Chip key={id} size="small" label={name(id)} onDelete={() => { setNamed((cur) => cur.filter((x) => x !== id)); }} aria-label={`${name(id)}, press Delete to remove`} />) : <Text muted>Nobody named.</Text>}
          </Box>
          <Box sx={{ display: "flex", gap: 1 }}>
            <TextField select size="small" value={pick} onChange={(e) => { setPick(e.target.value); }} slotProps={{ htmlInput: { "aria-label": "Person to add" } }} sx={{ flex: 1 }}>
              {view.people.map((p) => <MenuItem key={p.id} value={p.id}>{p.name} · {p.department}</MenuItem>)}
            </TextField>
            <Button size="small" onClick={() => { setNamed((cur) => (cur.includes(pick) ? cur : [...cur, pick])); }}>Add</Button>
          </Box>
          <Text muted>Confidential collections: only these people and the groups above, never all staff.</Text>
        </Box>
      ) : null}
    </SidePanel>
  );
}

export default function AccessDocumentsPage() {
  const q = useApiQuery(api.getDocumentPermissions);
  const sync = useApiSend(api.syncPermissions);
  const [mode, setMode] = useState("By collection");
  const [dept, setDept] = useState(ALL);
  const [open, setOpen] = useState<string | null>(null);
  const [group, setGroup] = useState<string | null>(null);

  const colColumns: Column<CollectionAccess>[] = [
    { label: "Collection", width: "24%", render: (c) => <Box><b>{c.name}</b><Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>Owner: {c.owner}</Box></Box> },
    { label: "Who can search it", width: "22%", render: (c) => <Who c={c} /> },
    { label: "People", width: "9%", align: "right", render: (c) => n(c.people) },
    { label: "Template", width: "15%", render: (c) => (c.confidential ? <StatusChip label={CONF} tone="warn" /> : <Text>{c.template}</Text>) },
    { label: "Rules also come from", width: "18%", render: (c) => <Text>{c.rulesFrom}</Text> },
    { label: "Last sync", width: "12%", render: (c) => <Text>{c.lastSync}</Text> },
  ];
  const groupColumns = (total: number): Column<GroupRow>[] => [
    { label: "Group", width: "20%", render: (g) => <b>{g.name}</b> },
    { label: "Department", width: "15%", render: (g) => <Text>{g.department}</Text> },
    { label: "Members", width: "9%", align: "right", render: (g) => n(g.members) },
    { label: "Can search", width: "42%", render: (g) => <Box><Text>{g.canSearch.length} of {total}</Text><Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>{g.canSearch.join(", ") || "Nothing"}</Box></Box> },
    { label: "Template", width: "14%", render: (g) => <Text>{g.template}</Text> },
  ];

  return (
    <Section>
      <PageHeader
        title="Document permissions"
        subtitle="Which groups can search each collection. Utinix also keeps each file’s own permissions from its source, and checks both inside the search itself."
        actions={<Button startIcon={<Icon name="retry" fontSize="small" />} loading={sync.pending} onClick={() => { sync.send({}, { done: () => "Permission sync started for all collections" }); }}>Sync from sources</Button>}
      />
      <Loadable query={q}>
        {(v) => {
          const dGroups = dept === ALL ? null : new Set(v.groups.filter((g) => g.department === dept).map((g) => g.name));
          const cols = v.collections.filter((c) => !dGroups || c.owner === dept || c.allStaff || c.groups.some((g) => dGroups.has(g)));
          const gs = v.groups.filter((g) => !dGroups || dGroups.has(g.name));
          const depts = [ALL, ...new Set(v.groups.map((g) => g.department))];
          const panel = open ? v.collections.find((c) => c.id === open) : undefined;
          return (
            <>
              <StatGrid
                stats={[
                  { label: "Documents with access rules", value: n(v.stats.documentsWithRules), tone: "pri", icon: "lock" },
                  { label: "Last sync from sources", value: v.stats.lastSync, tone: "sec", icon: "retry" },
                  { label: "Permission leaks in tests", value: String(v.stats.leaks), tone: "ok", icon: "shield" },
                  { label: "Confidential collections", value: String(v.stats.confidential), tone: "warn", icon: "eye" },
                ]}
              />
              <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
                <SegmentFilter label="View" options={["By collection", "By group"]} value={mode} onChange={setMode} />
                <TextField select size="small" value={dept} onChange={(e) => { setDept(e.target.value); }} slotProps={{ htmlInput: { "aria-label": "Department" } }} sx={{ minWidth: 200 }}>
                  {depts.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
                </TextField>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{mode === "By group" ? "Click a group to change what it can search." : "Click a collection to choose its groups."}</Typography>
              </Box>
              {mode === "By collection" ? (
                <RowTable rows={cols} columns={colColumns} onRowClick={(c) => { setOpen(c.id); }} rowLabel={(c) => `Open ${c.name}`} empty="No collection is visible to this department." />
              ) : (
                <RowTable rows={gs} columns={groupColumns(v.collections.length)} onRowClick={(g) => { setGroup(g.id); }} rowLabel={(g) => `Open ${g.name}`} />
              )}
              <Callout>
                A person finds a document only if one of their groups can search the collection <b>and</b> the file’s own permissions in the source (SharePoint, file share, e-Office) allow them. Confidential collections are never open to all staff.
              </Callout>
              {panel ? <CollectionPanel key={panel.id} c={panel} view={v} onClose={() => { setOpen(null); }} /> : null}
            </>
          );
        }}
      </Loadable>
      {group ? <GroupPanel groupId={group} onClose={() => { setGroup(null); }} /> : null}
    </Section>
  );
}
