import { useState } from "react";
import Box from "@mui/material/Box";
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
    <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "minmax(0, 2fr) minmax(0, 1fr)" }, alignItems: "start" }}>
    <Stack spacing={2}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
        Project instructions
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        Utinix AI follows these in every chat in this project. Keep them short and specific.
      </Typography>
      <Paper
        elevation={0}
        sx={{ p: 2, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}
      >
        <TextField
          value={value}
          onChange={(e) => { setValue(e.target.value); }}
          multiline
          minRows={12}
          fullWidth
          placeholder="Explain the role, scope, tone and non-goals for this project…"
          variant="standard"
          slotProps={{ input: { disableUnderline: true, sx: { fontSize: 15 } } }}
        />
      </Paper>
      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
        <Button disabled={!dirty} onClick={() => { setValue(initial); }}>
          Discard changes
        </Button>
        <Button variant="contained" disabled={!dirty || saving} onClick={() => void submit()}>
          Save instructions
        </Button>
      </Stack>
    </Stack>
    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Tips</Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.25, color: "text.secondary", fontSize: 14, "& li": { mb: 0.75 } }}>
        <li>Say who the answers are for and what tone to use.</li>
        <li>Name the files that are the source of truth.</li>
        <li>Give formatting rules - units, number format, tables.</li>
        <li>Keep it under 300 words.</li>
      </Box>
    </Paper>
    </Box>
  );
};

export default ProjectInstructions;
