import { useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export interface AssistantSetupValues {
  name: string;
  desc: string;
  instructions: string;
  welcome: string;
  starters: string[];
  length: "short" | "medium" | "long";
  languages: string[];
}

export interface AssistantSetupProps {
  initial: AssistantSetupValues;
  onSave: (v: AssistantSetupValues) => Promise<void> | void;
}

const AssistantSetup = ({ initial, onSave }: AssistantSetupProps): JSX.Element => {
  const [values, setValues] = useState(initial);

  const set = <K extends keyof AssistantSetupValues>(k: K, v: AssistantSetupValues[K]): void => {
    setValues((s) => ({ ...s, [k]: v }));
  };

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  return (
    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
        Setup
      </Typography>
      <Stack spacing={2}>
        <TextField label="Name" value={values.name} onChange={(e) => { set("name", e.target.value); }} />
        <TextField
          label="Description"
          value={values.desc}
          onChange={(e) => { set("desc", e.target.value); }}
          multiline
          minRows={2}
        />
        <TextField
          label="Instructions"
          value={values.instructions}
          onChange={(e) => { set("instructions", e.target.value); }}
          multiline
          minRows={6}
          helperText="Role, scope, tone and non-goals the assistant should follow."
        />
        <TextField
          label="Welcome message"
          value={values.welcome}
          onChange={(e) => { set("welcome", e.target.value); }}
        />
        <Autocomplete
          multiple
          freeSolo
          options={[] as string[]}
          value={values.starters}
          onChange={(_, v) => {
            set("starters", v);
          }}
          renderValue={(value, getItemProps) =>
            value.map((option, index) => {
              const { key, ...itemProps } = getItemProps({ index });
              return <Chip variant="outlined" label={option} key={key} {...itemProps} />;
            })
          }
          renderInput={(params) => (
            <TextField {...params} label="Suggested questions" placeholder="Add a suggestion and press Enter" />
          )}
        />
        <FormControl>
          <InputLabel>Answer length</InputLabel>
          <Select
            label="Answer length"
            value={values.length}
            onChange={(e) => { set("length", e.target.value); }}
          >
            <MenuItem value="short">Short</MenuItem>
            <MenuItem value="medium">Medium</MenuItem>
            <MenuItem value="long">Long</MenuItem>
          </Select>
        </FormControl>
        <Autocomplete
          multiple
          options={["en", "hi", "bn", "ta", "te", "mr", "kn", "or"]}
          value={values.languages}
          onChange={(_, v) => { set("languages", v); }}
          renderInput={(params) => (
            <TextField {...params} label="Languages" placeholder="Pick supported languages" />
          )}
        />
      </Stack>
      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", mt: 3 }}>
        <Button onClick={() => { setValues(initial); }} disabled={!dirty}>Discard</Button>
        <Button variant="contained" disabled={!dirty} onClick={() => void onSave(values)}>
          Save to draft
        </Button>
      </Stack>
    </Paper>
  );
};

export default AssistantSetup;
