import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CapacityBar from "components/common/CapacityBar";

export interface UsageCell { used: number; limit: number }
export interface UsageValues {
  messages: UsageCell;
  research: UsageCell;
  files: UsageCell;
  topAssistant: string;
}

const SettingsUsage = ({
  usage,
  onRequestHigher,
}: {
  usage: UsageValues;
  onRequestHigher: (kind: "messages" | "research" | "model") => void;
}): JSX.Element => (
  <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
    <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Usage</Typography>
    <Stack spacing={2}>
      <CapacityBar label="Messages" usedPct={(usage.messages.used / usage.messages.limit) * 100} detailText={`${String(usage.messages.used)} / ${String(usage.messages.limit)}`} />
      <CapacityBar label="Research runs" usedPct={(usage.research.used / usage.research.limit) * 100} detailText={`${String(usage.research.used)} / ${String(usage.research.limit)}`} />
      <CapacityBar label="Files uploaded" usedPct={(usage.files.used / usage.files.limit) * 100} detailText={`${String(usage.files.used)} / ${String(usage.files.limit)}`} />
    </Stack>
    <Typography variant="body2" sx={{ color: "text.secondary", mt: 3 }}>
      Top assistant this quarter: <b>{usage.topAssistant}</b>
    </Typography>
    <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
      <Button variant="outlined" onClick={() => { onRequestHigher("messages"); }}>Ask for higher message limit</Button>
      <Button variant="outlined" onClick={() => { onRequestHigher("research"); }}>Ask for more research runs</Button>
    </Stack>
  </Paper>
);

export default SettingsUsage;
