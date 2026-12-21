// Models & GPUs › Customisation (/models/adapters): small adapters trained on your examples, only
// where tests show a gap. Data: models.listAdapters, models.createAdapterJob.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import * as api from "../../api/endpoints/models";
import { useApiQuery, useApiSend } from "../../api/hooks";
import type { AdaptersView } from "../../api/types/models";
import { Callout, Columns, Icon, Loadable, Modal, PageHeader, PersonAvatar, RowTable, Section, StatusChip, Text } from "../../components";

function NewJob({ view, onClose }: { view: AdaptersView; onClose: () => void }) {
  const send = useApiSend(api.createAdapterJob);
  const [name, setName] = useState("");
  const [base, setBase] = useState(view.bases[0] ?? "");
  const [data, setData] = useState(view.sources[0] ?? "");
  return (
    <Modal open onClose={onClose} title="New training job" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!name.trim()} loading={send.pending} onClick={() => { send.send({ name, base, data }, { done: (r) => r.message, then: onClose }); }}>Queue job</Button></>}>
      <Callout>Proof must show a gap first. Jobs train on one GPU inside your boundary and the adapter belongs to you.</Callout>
      <TextField label="Name" placeholder="e.g. Odia circular style" value={name} onChange={(e) => { setName(e.target.value); }} />
      <Columns cols={2}>
        <TextField select label="Base model" value={base} onChange={(e) => { setBase(e.target.value); }}>{view.bases.map((b) => <MenuItem key={b} value={b}>{b}</MenuItem>)}</TextField>
        <TextField select label="Training data" value={data} onChange={(e) => { setData(e.target.value); }}>{view.sources.map((b) => <MenuItem key={b} value={b}>{b}</MenuItem>)}</TextField>
      </Columns>
    </Modal>
  );
}

export default function ModelsAdaptersPage() {
  const q = useApiQuery(api.listAdapters);
  const [adding, setAdding] = useState(false);
  return (
    <Section>
      <PageHeader
        title="Customisation"
        subtitle="Small adapters trained on your examples – only where tests show a gap. Policy and knowledge questions stay with search so answers keep their citations."
        actions={<Button variant="contained" startIcon={<Icon name="plus" fontSize="small" />} onClick={() => { setAdding(true); }}>New training job</Button>}
      />
      <Loadable query={q}>
        {(d) => (
          <>
            <RowTable
              rows={d.items}
              columns={[
                { label: "Adapter", width: "22%", render: (a) => <b style={{ fontSize: 13 }}>{a.name}</b> },
                { label: "Base model", width: "13%", render: (a) => a.base },
                { label: "Training data", width: "20%", render: (a) => <Text>{a.data}</Text> },
                { label: "Test result", width: "22%", render: (a) => <Text>{a.result}</Text> },
                { label: "Status", width: "10%", render: (a) => <StatusChip label={a.status} /> },
                { label: "Trained", width: "7%", render: (a) => a.trained },
                { label: "Owner", width: "6%", render: (a) => <Box title={a.owner}><PersonAvatar name={a.owner} /></Box> },
              ]}
            />
            {adding ? <NewJob view={d} onClose={() => { setAdding(false); }} /> : null}
          </>
        )}
      </Loadable>
      <Callout><b>When not to train:</b> if the answer lives in a document, add the document to a collection instead. Training is for style, formats and recognition tasks such as meter photos.</Callout>
    </Section>
  );
}
