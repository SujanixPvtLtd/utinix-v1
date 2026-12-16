import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

const shortcuts: { combo: string; action: string }[] = [
  { combo: "Ctrl + K", action: "Open command palette" },
  { combo: "Ctrl + N", action: "New chat" },
  { combo: "Ctrl + /", action: "Insert saved prompt" },
  { combo: "Ctrl + Enter", action: "Send message" },
  { combo: "Shift + Enter", action: "New line" },
];

const SettingsDesktop = (): JSX.Element => (
  <Stack spacing={3}>
    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Desktop app</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        Faster access, global shortcuts, screenshot capture into chat.
      </Typography>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
        <Button variant="outlined" startIcon={<Icon icon="logos:microsoft-windows" width={18} />}>
          Windows installer
        </Button>
        <Button variant="outlined" startIcon={<Icon icon="logos:apple" width={18} />}>
          macOS universal
        </Button>
        <Button variant="outlined" startIcon={<Icon icon="logos:linux-tux" width={18} />}>
          Linux .deb
        </Button>
      </Stack>
    </Paper>

    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Keyboard shortcuts</Typography>
      <Stack>
        {shortcuts.map((s) => (
          <Stack key={s.combo} direction="row" spacing={2} sx={{ alignItems: "center", py: 1, borderBottom: "1px solid var(--color-line)" }}>
            <Box
              component="kbd"
              sx={{
                fontFamily: "ui-monospace, monospace",
                fontSize: 12,
                px: 1.25,
                py: 0.25,
                borderRadius: 1,
                border: "1px solid var(--color-line2)",
                bgcolor: "var(--color-bg)",
                minWidth: 120,
                textAlign: "center",
              }}
            >
              {s.combo}
            </Box>
            <Typography variant="body2">{s.action}</Typography>
          </Stack>
        ))}
      </Stack>
    </Paper>
  </Stack>
);

export default SettingsDesktop;
