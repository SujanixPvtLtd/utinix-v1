import { useState } from "react";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export interface ProjectSettingsValues {
  name: string;
  desc: string;
  defaultModelId: string;
  allowMemberPublish: boolean;
}

export interface ProjectSettingsProps {
  initial: ProjectSettingsValues;
  models: { id: string; name: string }[];
  onSave: (values: ProjectSettingsValues) => Promise<void> | void;
  onArchive: () => Promise<void> | void;
  onDelete: () => Promise<void> | void;
}

const ProjectSettings = ({
  initial,
  models,
  onSave,
  onArchive,
  onDelete,
}: ProjectSettingsProps): JSX.Element => {
  const [values, setValues] = useState(initial);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  return (
    <Stack spacing={3}>
      <Paper
        elevation={0}
        sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}
      >
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
          General
        </Typography>
        <Stack spacing={2}>
          <TextField
            label="Name"
            value={values.name}
            onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
          />
          <TextField
            label="Description"
            value={values.desc}
            multiline
            minRows={3}
            onChange={(e) => setValues((v) => ({ ...v, desc: e.target.value }))}
          />
          <FormControl>
            <InputLabel>Default model</InputLabel>
            <Select
              label="Default model"
              value={values.defaultModelId}
              onChange={(e) =>
                setValues((v) => ({ ...v, defaultModelId: e.target.value }))
              }
            >
              {models.map((m) => (
                <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControlLabel
            control={
              <Switch
                checked={values.allowMemberPublish}
                onChange={(_, v) => setValues((s) => ({ ...s, allowMemberPublish: v }))}
              />
            }
            label="Allow members to publish artifacts from this project"
          />
        </Stack>
        <Stack direction="row" justifyContent="flex-end" sx={{ mt: 3 }} spacing={1}>
          <Button disabled={!dirty} onClick={() => setValues(initial)}>
            Discard
          </Button>
          <Button variant="contained" disabled={!dirty} onClick={() => void onSave(values)}>
            Save
          </Button>
        </Stack>
      </Paper>

      <Paper
        elevation={0}
        sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-err-l)", bgcolor: "var(--color-surface)" }}
      >
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1, color: "var(--color-err-t)" }}>
          Danger zone
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={2}>
          <Stack>
            <Typography variant="body2">Archive this project</Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Hidden from Mine; chats stay but no new chats land here.
            </Typography>
          </Stack>
          <Button onClick={() => void onArchive()}>Archive</Button>
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={2} sx={{ mt: 2 }}>
          <Stack>
            <Typography variant="body2">Delete this project</Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Permanent. Chats, files and instructions are removed.
            </Typography>
          </Stack>
          <Button color="error" variant="outlined" onClick={() => void onDelete()}>
            Delete project
          </Button>
        </Stack>
      </Paper>
    </Stack>
  );
};

export default ProjectSettings;
