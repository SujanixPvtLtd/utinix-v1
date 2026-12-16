import { useState } from "react";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Slider from "@mui/material/Slider";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";

export interface AppearanceValues {
  theme: "light" | "dark" | "system";
  fontFamily: string;
  fontSize: number;
  enterToSend: boolean;
  showThinking: boolean;
}

const SettingsAppearance = ({
  initial,
  onSave,
}: {
  initial: AppearanceValues;
  onSave: (v: AppearanceValues) => Promise<void> | void;
}): JSX.Element => {
  const [v, setV] = useState(initial);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  return (
    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Appearance</Typography>
      <Stack spacing={3}>
        <Stack spacing={1}>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>Theme</Typography>
          <ToggleButtonGroup
            exclusive
            value={v.theme}
            onChange={(_, value) => { if (value !== null) setV((s) => ({ ...s, theme: value as AppearanceValues["theme"] })); }}
          >
            <ToggleButton value="light">Light</ToggleButton>
            <ToggleButton value="dark">Dark</ToggleButton>
            <ToggleButton value="system">System</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <FormControl>
          <InputLabel>Font</InputLabel>
          <Select
            label="Font"
            value={v.fontFamily}
            onChange={(e) => { setV((s) => ({ ...s, fontFamily: e.target.value })); }}
          >
            <MenuItem value="Noto Sans">Noto Sans</MenuItem>
            <MenuItem value="Inter">Inter</MenuItem>
            <MenuItem value="DM Sans">DM Sans</MenuItem>
          </Select>
        </FormControl>
        <Stack>
          <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }}>Text size: {v.fontSize}px</Typography>
          <Slider
            min={13}
            max={18}
            value={v.fontSize}
            onChange={(_, value) => { setV((s) => ({ ...s, fontSize: value })); }}
          />
        </Stack>
        <FormControlLabel
          control={<Switch checked={v.enterToSend} onChange={(_, on) => { setV((s) => ({ ...s, enterToSend: on })); }} />}
          label="Enter sends the message (Shift + Enter for a new line)"
        />
        <FormControlLabel
          control={<Switch checked={v.showThinking} onChange={(_, on) => { setV((s) => ({ ...s, showThinking: on })); }} />}
          label="Show the assistant's thinking by default"
        />
      </Stack>
      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", mt: 3 }}>
        <Button disabled={!dirty} onClick={() => { setV(initial); }}>Discard</Button>
        <Button variant="contained" disabled={!dirty} onClick={() => void onSave(v)}>Save</Button>
      </Stack>
    </Paper>
  );
};

export default SettingsAppearance;
