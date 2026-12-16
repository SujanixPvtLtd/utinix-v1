import { useState } from "react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface SavedPrompt { id: string; name: string; body: string }

const SettingsPrompts = ({
  prompts,
  onAdd,
  onDelete,
}: {
  prompts: SavedPrompt[];
  onAdd: (name: string, body: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
}): JSX.Element => {
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  return (
    <Stack spacing={3}>
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Saved prompts</Typography>
        <Stack spacing={1}>
          {prompts.map((p) => (
            <Paper key={p.id} elevation={0} sx={{ p: 2, borderRadius: 2, bgcolor: "var(--color-bg2)" }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Icon icon="material-symbols:bookmark-outline-rounded" width={18} />
                <Typography sx={{ flex: 1, fontWeight: 500 }}>{p.name}</Typography>
                <IconButton size="small" onClick={() => void onDelete(p.id)} aria-label="Delete">
                  <Icon icon="material-symbols:delete-outline-rounded" width={18} />
                </IconButton>
              </Stack>
              <Typography variant="body2" sx={{ color: "text.secondary", mt: 1, whiteSpace: "pre-wrap" }}>
                {p.body}
              </Typography>
            </Paper>
          ))}
          {prompts.length === 0 && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>No saved prompts yet.</Typography>
          )}
        </Stack>
      </Paper>
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Add a prompt</Typography>
        <Stack spacing={1.5}>
          <TextField label="Name" value={name} onChange={(e) => { setName(e.target.value); }} />
          <TextField label="Body" value={body} onChange={(e) => { setBody(e.target.value); }} multiline minRows={3} />
          <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
            <Button
              variant="contained"
              onClick={() => { void (async () => {
                if (name.trim() === "" || body.trim() === "") return;
                await onAdd(name, body);
                setName("");
                setBody("");
              })(); }}
            >
              Add
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Stack>
  );
};

export default SettingsPrompts;
