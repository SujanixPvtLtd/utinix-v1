// Deployment › Network zone (/deployment/network): IT zone only, no route to grid control systems.
// Air-gap mode is requested here and takes effect after a second security admin approves.
// Data: deployment.getNetwork, deployment.requestAirGap.
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import * as api from "../../api/endpoints/deployment";
import { useApiQuery, useApiSend } from "../../api/hooks";
import { Heading, Loadable, Modal, PageHeader, Panel, RowTable, Section, SettingRow, StatusChip, Text } from "../../components";

function AirGap({ on, onClose }: { on: boolean; onClose: () => void }) {
  const send = useApiSend(api.requestAirGap);
  const [reason, setReason] = useState("");
  return (
    <Modal open onClose={onClose} title={on ? "Turn on air-gap mode?" : "Turn off air-gap mode?"} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!reason.trim()} loading={send.pending} onClick={() => { send.send({ on, reason }, { done: (r) => r.message, then: onClose }); }}>{on ? "Request air-gap" : "Request reconnection"}</Button></>}>
      <Text muted>{on ? "The platform disconnects from the internal mirror. Updates then arrive only as signed offline bundles. Needs a second security admin." : "The platform reconnects to the internal mirror. Needs a second security admin."}</Text>
      <TextField label="Reason (shown to the second approver)" value={reason} onChange={(e) => { setReason(e.target.value); }} />
    </Modal>
  );
}

export default function DeploymentNetworkPage() {
  const q = useApiQuery(api.getNetwork);
  const [asking, setAsking] = useState<boolean | null>(null);
  return (
    <Section>
      <PageHeader title="Network zone" subtitle="IT zone only. Outbound internet blocked except your internal mirror. No route to grid control systems." />
      <Loadable query={q}>
        {(d) => (
          <>
            <Panel outlined>
              <SettingRow label="Air-gap mode" note="Disconnect from the internal mirror; updates arrive as signed offline bundles only">
                {d.airGap === "Waiting for second approver" ? <StatusChip label={d.airGap} tone="warn" /> : <Button size="small" variant="outlined" onClick={() => { setAsking(d.airGap === "Off"); }}>{d.airGap === "Off" ? "Turn on" : "Turn off"}</Button>}
              </SettingRow>
              <SettingRow label="Outbound internet" note="Blocked at the firewall"><StatusChip label="Blocked" tone="err" /></SettingRow>
              <SettingRow label="Route to OT zone (SCADA, ADMS, substations)" note="None. Verified by network scan Dec 1"><StatusChip label="No route" tone="ok" /></SettingRow>
            </Panel>
            <Heading>Allowed flows</Heading>
            <RowTable
              rows={d.flows}
              columns={[
                { label: "From", width: "28%", render: (f) => f.from },
                { label: "To", width: "34%", render: (f) => f.to },
                { label: "Ports", width: "14%", render: (f) => <code style={{ fontSize: 13 }}>{f.ports}</code> },
                { label: "Rule", width: "24%", render: (f) => <StatusChip label={f.rule} /> },
              ]}
            />
          </>
        )}
      </Loadable>
      {asking !== null ? <AirGap on={asking} onClose={() => { setAsking(null); }} /> : null}
    </Section>
  );
}
