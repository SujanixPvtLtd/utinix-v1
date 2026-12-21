// Deployment › Backup and disaster recovery (/deployment/backup): tested restores and a warm standby.
// Data: deployment.getBackups, deployment.scheduleDrill.
import Button from "@mui/material/Button";
import { useState } from "react";
import * as api from "../../api/endpoints/deployment";
import { useApiQuery, useApiSend } from "../../api/hooks";
import { Callout, ConfirmDialog, Icon, Loadable, PageHeader, RowTable, Section, StatGrid, StatusChip } from "../../components";

export default function DeploymentBackupPage() {
  const q = useApiQuery(api.getBackups);
  const send = useApiSend(api.scheduleDrill);
  const [asking, setAsking] = useState(false);
  return (
    <Section>
      <PageHeader title="Backup and disaster recovery" subtitle="Tested restores and a warm standby site." actions={<Button variant="contained" startIcon={<Icon name="play" fontSize="small" />} disabled={Boolean(q.data?.drill)} onClick={() => { setAsking(true); }}>Run failover drill</Button>} />
      <Loadable query={q}>
        {(d) => (
          <>
            {d.drill ? <Callout>{d.drill}</Callout> : null}
            <StatGrid stats={d.stats} />
            <RowTable
              rows={d.items}
              columns={[
                { label: "Backup", width: "30%", render: (b) => <b style={{ fontSize: 13 }}>{b.backup}</b> },
                { label: "Started", width: "20%", render: (b) => b.started },
                { label: "Size", width: "15%", align: "right", render: (b) => b.size },
                { label: "Where", width: "20%", render: (b) => b.where },
                { label: "Result", width: "15%", render: (b) => <StatusChip label={b.result} /> },
              ]}
            />
          </>
        )}
      </Loadable>
      <ConfirmDialog open={asking} danger={false} title="Run failover drill?" text="Traffic moves to the standby site for 15 minutes, then back. Users may see one slow answer." confirm="Start drill" pending={send.pending} onClose={() => { setAsking(false); }} onConfirm={() => { send.send({}, { done: (r) => r.message, then: () => { setAsking(false); } }); }} />
    </Section>
  );
}
