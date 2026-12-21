// Deployment › Updates (/deployment/updates): signed bundles, applied in staging first and promoted
// after Proof passes. Data: deployment.listUpdates, deployment.promoteUpdate, deployment.uploadBundle.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useRef, useState } from "react";
import * as api from "../../api/endpoints/deployment";
import { useApiQuery, useApiSend } from "../../api/hooks";
import type { UpdateRow } from "../../api/types/deployment";
import { ConfirmDialog, Icon, Loadable, PageHeader, RowTable, Section, StatusChip, Text } from "../../components";

export default function DeploymentUpdatesPage() {
  const q = useApiQuery(api.listUpdates);
  const promote = useApiSend(api.promoteUpdate);
  const upload = useApiSend(api.uploadBundle);
  const [confirm, setConfirm] = useState<UpdateRow | null>(null);
  const file = useRef<HTMLInputElement>(null);
  return (
    <Section>
      <PageHeader
        title="Updates"
        subtitle="Signed update bundles, applied in staging first and promoted after Proof passes."
        actions={<>
          <input ref={file} type="file" accept=".utxb" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.send({ fileName: f.name }, { done: (r) => r.message }); e.target.value = ""; }} />
          <Button startIcon={<Icon name="upload" fontSize="small" />} loading={upload.pending} onClick={() => { file.current?.click(); }}>Upload offline bundle</Button>
        </>}
      />
      <Loadable query={q}>
        {(d) => (
          <RowTable
            rows={d.items}
            columns={[
              { label: "Bundle", width: "12%", render: (u) => <code style={{ fontSize: 13 }}>{u.bundle}</code> },
              { label: "Released", width: "10%", render: (u) => u.released },
              { label: "Signature", width: "12%", render: (u) => <StatusChip label={u.signature} /> },
              { label: "Contents", width: "46%", render: (u) => <Text>{u.contents}</Text> },
              { label: "Status", width: "20%", render: (u) => <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}><StatusChip label={u.status} />{u.status === "In staging" ? <Button size="small" variant="contained" onClick={() => { setConfirm(u); }}>Promote</Button> : null}</Box> },
            ]}
          />
        )}
      </Loadable>
      <ConfirmDialog open={confirm !== null} danger={false} title={`Promote ${confirm?.bundle ?? ""} to production?`} text="Proof passed in staging. The rollout is rolling, node by node, with automatic rollback on failed health checks." confirm="Promote" pending={promote.pending} onClose={() => { setConfirm(null); }} onConfirm={() => { if (confirm) promote.send({}, { params: { bundleId: confirm.id }, done: (r) => r.message, then: () => { setConfirm(null); } }); }} />
    </Section>
  );
}
