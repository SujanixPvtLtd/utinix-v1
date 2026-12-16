import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface CapabilityRow {
  key: string;
  label: string;
  enabled: boolean;
  source?: string;
}

const SettingsCapabilities = ({ rows }: { rows: CapabilityRow[] }): JSX.Element => (
  <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
    <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Capabilities</Typography>
    <Stack divider={<div style={{ height: 1, background: "var(--color-line)" }} />}>
      {rows.map((c) => (
        <Stack key={c.key} direction="row" alignItems="center" spacing={2} sx={{ py: 1.5 }}>
          <Icon icon="material-symbols:tune-rounded" width={18} />
          <Stack sx={{ flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>{c.label}</Typography>
            {c.source !== undefined && (
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{c.source}</Typography>
            )}
          </Stack>
          <Switch checked={c.enabled} disabled />
        </Stack>
      ))}
    </Stack>
  </Paper>
);

export default SettingsCapabilities;
