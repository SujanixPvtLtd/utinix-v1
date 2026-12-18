import { useState } from "react";
import dayjs, { type Dayjs } from "dayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import FormLabel from "@mui/material/FormLabel";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Dialog from "components/common/Dialog";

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

const channels: Array<[string, string]> = [["In-app", "In-app notification"], ["Email", "Email"], ["Teams", "Teams channel"]];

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
    <Dialog
      open={open}
      onClose={onClose}
      width="lg"
      title={initial === null ? "New scheduled task" : "Edit scheduled task"}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" disabled={busy} onClick={() => void submit()}>
            {initial === null ? "Create task" : "Save"}
          </Button>
        </>
      }
    >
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
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: `repeat(${v.repeat === "once" ? "4" : "3"}, minmax(0, 1fr))` } }}>
        <TextField select label="Repeat" value={v.repeat} onChange={(e) => { setV((s) => ({ ...s, repeat: e.target.value as ScheduledFormValues["repeat"] })); }}>
          <MenuItem value="weekday">Every weekday</MenuItem>
          <MenuItem value="daily">Daily</MenuItem>
          <MenuItem value="weekly">Weekly</MenuItem>
          <MenuItem value="monthly">Monthly</MenuItem>
          <MenuItem value="once">Once</MenuItem>
        </TextField>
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
        <TextField select label="Project" value={v.projectId} onChange={(e) => { setV((s) => ({ ...s, projectId: e.target.value })); }}>
          {projects.map((p) => (
            <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
          ))}
        </TextField>
      </Box>
      <FormControl sx={{ gap: "6px" }}>
        <FormLabel>Deliver results to</FormLabel>
        <FormGroup row sx={{ gap: 2 }}>
          {channels.map(([c, label]) => (
            <FormControlLabel
              key={c}
              label={label}
              control={
                <Checkbox
                  size="small"
                  checked={v.notify.includes(c)}
                  onChange={(_, on) => { setV((s) => ({ ...s, notify: on ? [...s.notify, c] : s.notify.filter((x) => x !== c) })); }}
                />
              }
            />
          ))}
        </FormGroup>
      </FormControl>
      <Box sx={{ display: "flex", gap: "10px", p: "12px 14px", borderRadius: "12px", bgcolor: "var(--color-secondary-l)", color: "var(--color-secondary-t)", fontSize: 14 }}>
        <Icon icon="material-symbols:info-outline-rounded" width={18} style={{ flex: "none", marginTop: 2 }} />
        <div>
          Scheduled runs use your permissions and the connectors turned on for the project. Write actions always wait
          for your approval.
        </div>
      </Box>
    </Dialog>
  );
};

export default NewScheduledDialog;
