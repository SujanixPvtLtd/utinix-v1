import { useState } from "react";
import dayjs, { type Dayjs } from "dayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export interface ScheduledFormValues {
  name: string;
  prompt: string;
  repeat: "once" | "weekday" | "daily" | "weekly" | "monthly";
  time: string;
  date?: string;
  projectId: string;
  notify: string[];
}

export interface NewScheduledDialogProps {
  open: boolean;
  onClose: () => void;
  projects: { id: string; name: string }[];
  /** When set, the dialog edits this task instead of creating a new one. Read at mount: remount with a key to reset. */
  initial?: ScheduledFormValues | null;
  onCreate: (v: ScheduledFormValues) => Promise<void> | void;
}

const channels = ["In-app", "Email", "Teams"];

const blank = (projectId: string): ScheduledFormValues => ({
  name: "",
  prompt: "",
  repeat: "weekday",
  time: "08:30",
  projectId,
  notify: ["In-app"],
});

const NewScheduledDialog = ({ open, onClose, projects, initial = null, onCreate }: NewScheduledDialogProps): JSX.Element => {
  const defaultProject = projects[0]?.id ?? "";
  const [v, setV] = useState<ScheduledFormValues>(initial ?? blank(defaultProject));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const nameErr = touched && v.name.trim() === "";
  const promptErr = touched && v.prompt.trim() === "";

  const submit = async (): Promise<void> => {
    setTouched(true);
    if (v.name.trim() === "" || v.prompt.trim() === "") return;
    setBusy(true);
    try {
      await onCreate(v);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const time: Dayjs | null = v.time === "" ? null : dayjs(`2000-01-01T${v.time}`);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>{initial === null ? "New scheduled task" : "Edit scheduled task"}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Name"
            placeholder="e.g. Weekly arrears digest"
            value={v.name}
            required
            error={nameErr}
            helperText={nameErr ? "Give the task a name." : undefined}
            onChange={(e) => { setV((s) => ({ ...s, name: e.target.value })); }}
          />
          <TextField
            label="What should Utinix AI do?"
            placeholder="Write the prompt as you would in a chat"
            value={v.prompt}
            required
            error={promptErr}
            helperText={promptErr ? "Write the prompt to run." : undefined}
            onChange={(e) => { setV((s) => ({ ...s, prompt: e.target.value })); }}
            multiline
            minRows={4}
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <FormControl fullWidth>
              <InputLabel id="ns-repeat">Repeat</InputLabel>
              <Select
                labelId="ns-repeat"
                label="Repeat"
                value={v.repeat}
                onChange={(e) => { setV((s) => ({ ...s, repeat: e.target.value })); }}
              >
                <MenuItem value="weekday">Every weekday</MenuItem>
                <MenuItem value="daily">Daily</MenuItem>
                <MenuItem value="weekly">Weekly</MenuItem>
                <MenuItem value="monthly">Monthly</MenuItem>
                <MenuItem value="once">Once</MenuItem>
              </Select>
            </FormControl>
            {v.repeat === "once" && (
              <DatePicker
                label="Date"
                value={v.date === undefined || v.date === "" ? null : dayjs(v.date)}
                disablePast
                onChange={(d) => { setV((s) => ({ ...s, date: d?.isValid() === true ? d.format("YYYY-MM-DD") : "" })); }}
              />
            )}
            <TimePicker
              label="Time"
              value={time}
              onChange={(t) => { setV((s) => ({ ...s, time: t?.isValid() === true ? t.format("HH:mm") : s.time })); }}
              slotProps={{ textField: { fullWidth: true } }}
            />
          </Stack>
          <FormControl fullWidth>
            <InputLabel id="ns-project">Project</InputLabel>
            <Select
              labelId="ns-project"
              label="Project"
              value={v.projectId}
              onChange={(e) => { setV((s) => ({ ...s, projectId: e.target.value })); }}
            >
              {projects.map((p) => (
                <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <div>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>Deliver results to</Typography>
            <FormGroup row>
              {channels.map((c) => (
                <FormControlLabel
                  key={c}
                  label={c}
                  control={
                    <Checkbox
                      checked={v.notify.includes(c)}
                      onChange={(_, on) => { setV((s) => ({
                          ...s,
                          notify: on ? [...s.notify, c] : s.notify.filter((x) => x !== c),
                        })); }
                      }
                    />
                  }
                />
              ))}
            </FormGroup>
          </div>
          <Alert severity="info">
            Scheduled runs use your permissions and the connectors turned on for the project. Write actions
            always wait for your approval.
          </Alert>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy} onClick={() => void submit()}>
          {initial === null ? "Create task" : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default NewScheduledDialog;
