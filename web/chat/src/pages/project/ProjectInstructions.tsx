import { useState } from "react";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export interface ProjectInstructionsProps {
  initial: string;
  onSave: (value: string) => Promise<void> | void;
}

const ProjectInstructions = ({ initial, onSave }: ProjectInstructionsProps): JSX.Element => {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = value !== initial;

  const submit = async (): Promise<void> => {
    setSaving(true);
    try {
      await onSave(value);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
        Instructions for this project
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        These instructions are added to every chat inside this project. Keep them short and specific.
      </Typography>
      <Paper
        elevation={0}
        sx={{ p: 2, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}
      >
        <TextField
          value={value}
          onChange={(e) => setValue(e.target.value)}
          multiline
          minRows={12}
          fullWidth
          placeholder="Explain the role, scope, tone and non-goals for this project…"
          variant="standard"
          slotProps={{ input: { disableUnderline: true, sx: { fontSize: 15 } } }}
        />
      </Paper>
      <Stack direction="row" justifyContent="flex-end" spacing={1}>
        <Button disabled={!dirty} onClick={() => setValue(initial)}>
          Discard
        </Button>
        <Button variant="contained" disabled={!dirty || saving} onClick={() => void submit()}>
          Save
        </Button>
      </Stack>
    </Stack>
  );
};

export default ProjectInstructions;
