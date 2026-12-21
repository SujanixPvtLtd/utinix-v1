// Models & GPUs › Origin policy (/models/origin): only approved publisher origins can be registered.
// Signed packages and re-testing after upgrades are always on. Data: models.getOriginPolicy, models.updateOriginPolicy.
import Switch from "@mui/material/Switch";
import * as api from "../../api/endpoints/models";
import { useApiQuery } from "../../api/hooks";
import { Heading, Loadable, PageHeader, Panel, RowTable, Section, SettingRow, SettingSwitch, StatusChip } from "../../components";

export default function ModelsOriginPage() {
  const q = useApiQuery(api.getOriginPolicy);
  return (
    <Section>
      <PageHeader title="Origin policy" subtitle="Exclude models by publisher country in one setting. Only approved origins can be registered." />
      <Loadable query={q}>
        {(d) => (
          <>
            <Panel outlined>
              <SettingRow label="Only allow models from approved origins" note="Models from excluded countries cannot be added to the register"><SettingSwitch ep={api.updateOriginPolicy} field="approvedOnly" label="Origin policy" value={d.approvedOnly} /></SettingRow>
              <SettingRow label="Require a signed package and malware scan" note="Before any model reaches the mirror"><Switch size="small" checked disabled slotProps={{ input: { "aria-label": "Signed packages" } }} /></SettingRow>
              <SettingRow label="Re-test after every model upgrade" note="Upgrades are a configuration change followed by a Proof run"><Switch size="small" checked disabled slotProps={{ input: { "aria-label": "Re-test" } }} /></SettingRow>
            </Panel>
            <Heading>Publisher origins</Heading>
            <RowTable
              rows={d.origins}
              columns={[
                { label: "Origin", width: "40%", render: (o) => o.origin },
                { label: "Policy", width: "30%", render: (o) => <StatusChip label={o.policy} tone={o.policy === "Allow" ? "ok" : "err"} /> },
                { label: "Models in register", width: "30%", align: "right", render: (o) => o.models },
              ]}
            />
          </>
        )}
      </Loadable>
    </Section>
  );
}
