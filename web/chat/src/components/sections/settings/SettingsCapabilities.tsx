import { Link as RouterLink } from "react-router";
import Button from "@mui/material/Button";
import { Section, SetRow, Toggle } from "components/sections/settings/settingsUi";

export interface CapabilityRow {
  key: string;
  label: string;
  enabled: boolean;
  source?: string;
  locked?: boolean;
}

const SettingsCapabilities = ({
  rows,
  connectedCount,
  onToggle,
}: {
  rows: CapabilityRow[];
  connectedCount: number;
  onToggle?: (key: string, on: boolean) => void;
}): JSX.Element => (
  <Section title="Capabilities" sub="Turn features on or off for your own chats.">
    {rows.map((c) => (
      <SetRow key={c.key} title={c.label} {...(c.source !== undefined && { sub: c.source })}>
        <Toggle checked={c.enabled} label={c.label} disabled={c.locked === true || onToggle === undefined} onChange={(on) => { onToggle?.(c.key, on); }} />
      </SetRow>
    ))}
    <SetRow title="Connectors" sub={`${String(connectedCount)} connected`}>
      <Button component={RouterLink} to="/connectors" size="small" variant="outlined" color="inherit" sx={{ borderColor: "var(--color-line)", fontWeight: 500 }}>
        Manage connectors
      </Button>
    </SetRow>
  </Section>
);

export default SettingsCapabilities;
