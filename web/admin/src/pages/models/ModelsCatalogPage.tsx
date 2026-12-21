// Models & GPUs › Model register (/models/catalog): every model with licence, version and checksum.
// A row opens the model (approve or send back in review, retire when approved).
// Data: models.listModels, models.getModel, models.modelAction, models.submitModel, models.exportModelRegister.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import * as api from "../../api/endpoints/models";
import { useApiQuery, useApiSend } from "../../api/hooks";
import type { ModelsView } from "../../api/types/models";
import { ActionButton, Breakdown, Icon, IconBox, KeyValues, Loadable, Modal, PageHeader, RowTable, Section, SidePanel, StatusChip, Text } from "../../components";

function ModelPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useApiQuery(api.getModel, { modelId: id });
  const send = useApiSend(api.modelAction);
  const act = (action: "approve" | "reject" | "retire") => { send.send({ action }, { params: { modelId: id }, done: (r) => r.message }); };
  const d = q.data;
  return (
    <SidePanel
      open
      onClose={onClose}
      title={d ? `${d.model.tier} ${d.model.version}` : "Model"}
      sub={d?.model.usedFor}
      icon={<IconBox icon="cpu" tone="sec" />}
      footer={d?.actions.length ? <>
        {d.actions.includes("retire") ? <Button color="error" variant="outlined" loading={send.pending} onClick={() => { act("retire"); }}>Retire</Button> : null}
        {d.actions.includes("reject") ? <Button loading={send.pending} onClick={() => { act("reject"); }}>Send back</Button> : null}
        <Box sx={{ flex: 1 }} />
        {d.actions.includes("approve") ? <Button variant="contained" loading={send.pending} onClick={() => { act("approve"); }}>Approve</Button> : null}
      </> : null}
    >
      <Loadable query={q}>
        {({ model: m, approvedBy, benchmarks }) => (
          <>
            <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}><StatusChip label={m.status} /><Text muted>{m.origin}</Text></Box>
            <KeyValues items={[
              { label: "Size", value: m.size }, { label: "Licence", value: m.licence }, { label: "Checksum", value: <code style={{ fontSize: 12 }}>sha256:{m.checksum}</code> },
              { label: "Package", value: "Signed · scanned · internal mirror" }, { label: "Served on", value: m.servedOn }, { label: "Approved", value: m.approved === "—" ? "—" : `${m.approved} by ${approvedBy}` },
            ]} />
            <Text bold>Benchmarks on utility tasks</Text>
            <Breakdown items={benchmarks} />
          </>
        )}
      </Loadable>
    </SidePanel>
  );
}

function AddModel({ view, onClose }: { view: ModelsView; onClose: () => void }) {
  const send = useApiSend(api.submitModel);
  const [tier, setTier] = useState(view.tiers[0] ?? "");
  const [pkg, setPkg] = useState(view.packages[0] ?? "");
  const [origin, setOrigin] = useState(view.origins[0] ?? "");
  const sel = (label: string, value: string, set: (v: string) => void, opts: string[]) => <TextField select label={label} value={value} onChange={(e) => { set(e.target.value); }}>{opts.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}</TextField>;
  return (
    <Modal open onClose={onClose} title="Add a model for review" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" loading={send.pending} onClick={() => { send.send({ tier, package: pkg, origin }, { done: (r) => r.message, then: onClose }); }}>Submit</Button></>}>
      {sel("Tier", tier, setTier, view.tiers)}
      {sel("Package from internal mirror", pkg, setPkg, view.packages)}
      {sel("Publisher origin", origin, setOrigin, view.origins)}
      <Text muted>The model goes to staging and runs the full Proof suite before anyone can approve it.</Text>
    </Modal>
  );
}

export default function ModelsCatalogPage() {
  const q = useApiQuery(api.listModels);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  return (
    <Section>
      <PageHeader
        title="Model register"
        subtitle="Every approved model, with its licence, version, checksum and approval. Signed packages from your internal mirror."
        actions={<><ActionButton ep={api.exportModelRegister} label="Export register" icon="dl" /><Button variant="contained" startIcon={<Icon name="plus" fontSize="small" />} onClick={() => { setAdding(true); }}>Add model for review</Button></>}
      />
      <Loadable query={q}>
        {(d) => (
          <>
            <RowTable
              rows={d.items}
              onRowClick={(m) => { setOpen(m.id); }}
              rowLabel={(m) => `Open ${m.tier} ${m.version}`}
              columns={[
                { label: "Tier", width: "10%", render: (m) => <b style={{ fontSize: 13 }}>{m.tier}</b> },
                { label: "Used for", width: "24%", render: (m) => <Text>{m.usedFor}</Text> },
                { label: "Size", width: "13%", render: (m) => <Text>{m.size}</Text> },
                { label: "Version", width: "9%", render: (m) => <code style={{ fontSize: 13 }}>{m.version}</code> },
                { label: "Licence", width: "16%", render: (m) => <Text>{m.licence}</Text> },
                { label: "Checksum", width: "10%", render: (m) => <code style={{ fontSize: 12 }}>{m.checksum}</code> },
                { label: "Approved", width: "8%", render: (m) => m.approved },
                { label: "Status", width: "10%", render: (m) => <StatusChip label={m.status} /> },
              ]}
            />
            {adding ? <AddModel view={d} onClose={() => { setAdding(false); }} /> : null}
          </>
        )}
      </Loadable>
      {open ? <ModelPanel id={open} onClose={() => { setOpen(null); }} /> : null}
    </Section>
  );
}
