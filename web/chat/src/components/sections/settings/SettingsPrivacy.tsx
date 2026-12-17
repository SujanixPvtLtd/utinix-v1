import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

const SettingsPrivacy = ({
  archiveDays,
  onExport,
  onDeleteAllChats,
}: {
  archiveDays: number;
  onExport: () => Promise<void> | void;
  onDeleteAllChats: () => Promise<void> | void;
}): JSX.Element => (
  <Stack spacing={3}>
    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Archive policy</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        Idle chats auto-archive after <b>{archiveDays} days</b>. This policy is set by your organisation.
      </Typography>
    </Paper>

    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Export your data</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        Download your chats, artifacts and memory as a ZIP.
      </Typography>
      <Button variant="outlined" onClick={() => void onExport()}>Export data</Button>
    </Paper>

    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-err-l)", bgcolor: "var(--color-surface)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1, color: "var(--color-err-t)" }}>Delete all chats</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        Permanent. Your projects, memory and assistants stay.
      </Typography>
      <Button color="error" variant="outlined" onClick={() => void onDeleteAllChats()}>
        Delete all chats
      </Button>
    </Paper>
  </Stack>
);

export default SettingsPrivacy;
