import { useState } from "react";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface StyleItem { id: string; name: string; desc?: string; builtin?: boolean; defaultStyle?: boolean }

const SettingsStyles = ({
  styles,
  onAdd,
  onDelete,
  onSetDefault,
}: {
  styles: StyleItem[];
  onAdd: (name: string, sample: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  onSetDefault: (id: string) => Promise<void> | void;
}): JSX.Element => {
  const [name, setName] = useState("");
  const [sample, setSample] = useState("");
  return (
    <Stack spacing={3}>
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Writing styles</Typography>
        <Stack spacing={1}>
          {styles.map((s) => (
            <Stack key={s.id} direction="row" spacing={1.5} sx={{ alignItems: "center", py: 1, borderBottom: "1px solid var(--color-line)" }}>
              <Icon icon="material-symbols:format-quote-rounded" width={18} />
              <Stack sx={{ flex: 1 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>{s.name}</Typography>
                  {s.builtin === true && <Chip label="Built-in" size="small" />}
                  {s.defaultStyle === true && <Chip label="Default" size="small" color="primary" />}
                </Stack>
                {s.desc !== undefined && (
                  <Typography variant="caption" sx={{ color: "text.secondary" }}>{s.desc}</Typography>
                )}
              </Stack>
              {s.defaultStyle !== true && (
                <Button size="small" onClick={() => void onSetDefault(s.id)}>Make default</Button>
              )}
              {s.builtin !== true && (
                <IconButton size="small" onClick={() => void onDelete(s.id)} aria-label="Delete">
                  <Icon icon="material-symbols:delete-outline-rounded" width={18} />
                </IconButton>
              )}
            </Stack>
          ))}
        </Stack>
      </Paper>
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Add a style from a sample</Typography>
        <Stack spacing={1.5}>
          <TextField label="Name" value={name} onChange={(e) => { setName(e.target.value); }} />
          <TextField
            label="Paste a sample paragraph"
            value={sample}
            onChange={(e) => { setSample(e.target.value); }}
            multiline
            minRows={3}
          />
          <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
            <Button
              variant="contained"
              onClick={() => { void (async () => {
                if (name.trim() === "" || sample.trim() === "") return;
                await onAdd(name, sample);
                setName("");
                setSample("");
              })(); }}
            >
              Add style
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Stack>
  );
};

export default SettingsStyles;
