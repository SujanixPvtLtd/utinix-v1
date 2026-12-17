import { useState } from "react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface MemoryItem { id: string; text: string; addedAt: string }

const SettingsMemory = ({
  items,
  onAdd,
  onDelete,
  onClearAll,
}: {
  items: MemoryItem[];
  onAdd: (text: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  onClearAll: () => Promise<void> | void;
}): JSX.Element => {
  const [text, setText] = useState("");
  return (
    <Stack spacing={3}>
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>What Utinix AI remembers</Typography>
        <Stack spacing={1}>
          {items.map((m) => (
            <Stack key={m.id} direction="row" spacing={1} sx={{ alignItems: "flex-start", py: 1, borderBottom: "1px solid var(--color-line)" }}>
              <Icon icon="material-symbols:memory-rounded" width={18} />
              <Stack sx={{ flex: 1 }}>
                <Typography variant="body2">{m.text}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>Added {new Date(m.addedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</Typography>
              </Stack>
              <IconButton size="small" onClick={() => void onDelete(m.id)} aria-label="Forget">
                <Icon icon="material-symbols:close-rounded" width={18} />
              </IconButton>
            </Stack>
          ))}
          {items.length === 0 && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>Nothing remembered yet.</Typography>
          )}
        </Stack>
      </Paper>
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Stack spacing={1.5}>
          <TextField
            label="Add a memory"
            value={text}
            onChange={(e) => { setText(e.target.value); }}
            placeholder="E.g. I handle urban feeder complaints"
            multiline
            minRows={2}
          />
          <Stack direction="row" sx={{ justifyContent: "space-between" }}>
            <Button color="error" onClick={() => void onClearAll()}>
              Forget everything
            </Button>
            <Button
              variant="contained"
              onClick={() => { void (async () => {
                if (text.trim() === "") return;
                await onAdd(text);
                setText("");
              })(); }}
            >
              Add memory
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Stack>
  );
};

export default SettingsMemory;
