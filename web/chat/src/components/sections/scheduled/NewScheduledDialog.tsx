import { useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import Checkbox from "@mui/material/Checkbox";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import FormGroup from "@mui/material/FormGroup";

export interface ScheduledFormValues {
  name: string;
  prompt: string;
  repeat: "once" | "weekday" | "daily" | "weekly" | "monthly";
  time: string;
  projectId: string;
  notify: string[];
}

export interface NewScheduledDialogProps {
  open: boolean;
  onClose: () => void;
  projects: { id: string; name: string }[];
  onCreate: (v: ScheduledFormValues) => Promise<void> | void;
}

const channels = ["In-app", "Email", "Teams", "SMS"];

const NewScheduledDialog = ({ open, onClose, projects, onCreate }: NewScheduledDialogProps): JSX.Element => {
  const [v, setV] = useState<ScheduledFormValues>({
    name: "",
    prompt: "",
    repeat: "weekday",
    time: "09:00",
    projectId: projects[0]?.id ?? "",
    notify: ["In-app"],
  });

  const submit = async (): Promise<void> => {
    await onCreate(v);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>New scheduled task</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField label="Name" value={v.name} onChange={(e) => setV((s) => ({ ...s, name: e.target.value }))} />
          <TextField
            label="Prompt"
            value={v.prompt}
            onChange={(e) => setV((s) => ({ ...s, prompt: e.target.value }))}
            multiline
            minRows={4}
          />
          <Stack direction="row" spacing={2}>
            <FormControl fullWidth>
              <InputLabel>Repeat</InputLabel>
              <Select
                label="Repeat"
                value={v.repeat}
                onChange={(e) => setV((s) => ({ ...s, repeat: e.target.value as ScheduledFormValues["repeat"] }))}
              >
                <MenuItem value="once">Once</MenuItem>
                <MenuItem value="weekday">Every weekday</MenuItem>
                <MenuItem value="daily">Daily</MenuItem>
                <MenuItem value="weekly">Weekly</MenuItem>
                <MenuItem value="monthly">Monthly</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Time"
              type="time"
              value={v.time}
              onChange={(e) => setV((s) => ({ ...s, time: e.target.value }))}
              sx={{ width: 160 }}
            />
          </Stack>
          <FormControl fullWidth>
            <InputLabel>Project</InputLabel>
            <Select
              label="Project"
              value={v.projectId}
              onChange={(e) => setV((s) => ({ ...s, projectId: e.target.value }))}
            >
              {projects.map((p) => (
                <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormGroup row>
            {channels.map((c) => (
              <FormControlLabel
                key={c}
                label={c}
                control={
                  <Checkbox
                    checked={v.notify.includes(c)}
                    onChange={(_, on) =>
                      setV((s) => ({
                        ...s,
                        notify: on ? [...s.notify, c] : s.notify.filter((x) => x !== c),
                      }))
                    }
                  />
                }
              />
            ))}
          </FormGroup>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={v.name === "" || v.prompt === ""} onClick={() => void submit()}>
          Create
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default NewScheduledDialog;
