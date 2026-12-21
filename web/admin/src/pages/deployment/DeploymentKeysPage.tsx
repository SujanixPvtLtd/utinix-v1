// Deployment › Keys and secrets (/deployment/keys): encryption keys and connector credentials in your
// own vault. Data: deployment.listSecrets, deployment.rotateSecret, deployment.updateSecretPolicy.
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Switch from "@mui/material/Switch";
import * as api from "../../api/endpoints/deployment";
import { useApiQuery, useApiSend } from "../../api/hooks";
import { Loadable, PageHeader, Panel, RowTable, Section, SettingRow, SettingSwitch, Text } from "../../components";

export default function DeploymentKeysPage() {
  const q = useApiQuery(api.listSecrets);
  const rotate = useApiSend(api.rotateSecret);
  return (
    <Section>
      <PageHeader title="Keys and secrets" subtitle="Encryption keys and connector credentials live in your own vault. Utinix never holds them." />
      <Loadable query={q}>
        {(d) => (
          <>
            <RowTable
              rows={d.items}
              columns={[
                { label: "Secret", width: "30%", render: (s) => <b style={{ fontSize: 13 }}>{s.name}</b> },
                { label: "Type", width: "18%", render: (s) => s.type },
                { label: "Used by", width: "22%", render: (s) => s.usedBy },
                { label: "Last rotated", width: "14%", render: (s) => <Box component="span" sx={{ fontSize: 13, color: s.expired ? "error.main" : "text.primary" }}>{s.lastRotated}</Box> },
                { label: "", width: "16%", align: "right", render: (s) => <Button size="small" variant={s.expired ? "contained" : "outlined"} onClick={() => { rotate.send({}, { params: { secretId: s.id }, done: (r) => r.message }); }}>Rotate</Button> },
              ]}
            />
            <Panel outlined>
              <SettingRow label="Rotate credentials automatically" note="Every 90 days"><SettingSwitch ep={api.updateSecretPolicy} field="autoRotate" label="Auto-rotate" value={d.autoRotate} /></SettingRow>
              <SettingRow label="Require two people to export a key"><Switch size="small" checked disabled slotProps={{ input: { "aria-label": "Two-person rule" } }} /></SettingRow>
            </Panel>
            <Text muted>Values are never shown here; only the vault can read them.</Text>
          </>
        )}
      </Loadable>
    </Section>
  );
}
