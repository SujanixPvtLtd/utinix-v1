import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Section } from "components/sections/settings/settingsUi";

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
  <Section title="My usage" sub="Your own use this month. Limits are set by your department.">
    <Box sx={{ display: "grid", gap: "16px", mt: "6px", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" } }}>
      {([["Messages", usage.messages], ["Research runs", usage.research], ["Files uploaded", usage.files]] as const).map(([label, c]) => (
        <Stack key={label} spacing="10px" sx={{ bgcolor: "var(--color-bg2)", borderRadius: "14px", p: "18px" }}>
          <Stack direction="row" sx={{ fontSize: 13 }}>
            <Typography component="b" sx={{ flex: 1, fontSize: 13, fontWeight: 700 }}>{label}</Typography>
            <Typography component="span" sx={{ fontSize: 13, color: "text.secondary" }}>{c.used} of {c.limit}</Typography>
          </Stack>
          <Box sx={{ height: 6, borderRadius: "3px", bgcolor: "var(--color-line2)", overflow: "hidden" }}>
            <Box sx={{ width: `${String(Math.min(100, (c.used / c.limit) * 100))}%`, height: "100%", bgcolor: "var(--color-primary)", borderRadius: "3px" }} />
          </Box>
        </Stack>
      ))}
    </Box>
    <Stack direction="row" spacing="10px" sx={{ alignItems: "center", mt: "12px" }}>
      <Typography sx={{ flex: 1, fontSize: 13, color: "text.secondary" }}>
        Resets on 1 January. Most-used assistant: {usage.topAssistant}.
      </Typography>
      <Button variant="outlined" color="inherit" sx={{ borderColor: "var(--color-line)", fontWeight: 500 }} onClick={() => { onRequestHigher("messages"); }}>
        Ask for a higher limit
      </Button>
    </Stack>
  </Section>
);

export default SettingsUsage;
