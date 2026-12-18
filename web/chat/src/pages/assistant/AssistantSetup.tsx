import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Fld, IconBox, RefCard, SmBtn, Split, ibSx } from "components/sections/assistants/ui";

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
  icon: string;
  onSave: (v: AssistantSetupValues) => Promise<void> | void;
}

const LENGTHS: Array<[AssistantSetupValues["length"], string]> = [
  ["short", "Short – lead with the answer"],
  ["long", "Detailed – explain the reasoning"],
  ["medium", "Match the question"],
];
const LANGS: Array<[string, string]> = [["en", "English"], ["hi", "Hindi"], ["bn", "Bengali"], ["or", "Odia"]];
const LOCKED = ["Guardrails and personal-data masking", "Citations on every answer", "Model and spending limits", "Who can use it"];
const grid2 = { display: "grid", gap: "16px", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" } };

const AssistantSetup = ({ initial, icon, onSave }: AssistantSetupProps): JSX.Element => {
  const [v, setV] = useState(initial);
  const set = <K extends keyof AssistantSetupValues>(k: K, x: AssistantSetupValues[K]): void => {
    setV((s) => ({ ...s, [k]: x }));
  };
  const setStarter = (i: number, x: string): void => {
    set("starters", v.starters.map((s, j) => (j === i ? x : s)));
  };

  return (
    <Split
      a={
        <Stack sx={{ gap: "18px" }}>
          <Box sx={grid2}>
            <Fld label="Name" htmlFor="su1">
              <TextField id="su1" value={v.name} onChange={(e) => { set("name", e.target.value); }} />
            </Fld>
            <Fld label="Short description" htmlFor="su2">
              <TextField id="su2" value={v.desc} onChange={(e) => { set("desc", e.target.value); }} />
            </Fld>
          </Box>
          <Fld label="Instructions" htmlFor="su3" hint="What it’s for, who uses it, tone and format. It always cites sources – you can’t turn that off.">
            <TextField id="su3" multiline minRows={7} value={v.instructions} onChange={(e) => { set("instructions", e.target.value); }} />
          </Fld>
          <Fld label="Welcome message" htmlFor="su4">
            <TextField id="su4" value={v.welcome} onChange={(e) => { set("welcome", e.target.value); }} />
          </Fld>
          <Fld label="Suggested questions" hint="Shown when someone starts a chat with this assistant.">
            {v.starters.map((s, i) => (
              <Stack key={i} direction="row" sx={{ gap: "8px", alignItems: "center" }}>
                <TextField
                  value={s}
                  placeholder="A question people often ask"
                  slotProps={{ htmlInput: { "aria-label": `Suggested question ${String(i + 1)}` } }}
                  onChange={(e) => { setStarter(i, e.target.value); }}
                />
                <IconButton
                  sx={ibSx}
                  aria-label={`Remove question ${String(i + 1)}`}
                  onClick={() => { set("starters", v.starters.filter((_, j) => j !== i)); }}
                >
                  <Icon icon="material-symbols:close-rounded" width={18} />
                </IconButton>
              </Stack>
            ))}
            <SmBtn
              color="inherit"
              startIcon={<Icon icon="material-symbols:add-rounded" width={14} />}
              sx={{ alignSelf: "flex-start" }}
              onClick={() => { set("starters", [...v.starters, ""]); }}
            >
              Add a question
            </SmBtn>
          </Fld>
          <Box sx={grid2}>
            <Fld label="Default answer length" htmlFor="su5">
              <TextField id="su5" select value={v.length} onChange={(e) => { set("length", e.target.value as AssistantSetupValues["length"]); }}>
                {LENGTHS.map(([k, t]) => <MenuItem key={k} value={k}>{t}</MenuItem>)}
              </TextField>
            </Fld>
            <Fld label="Answers in">
              <Stack direction="row" sx={{ flexWrap: "wrap" }}>
                {LANGS.map(([k, t]) => (
                  <FormControlLabel
                    key={k}
                    label={t}
                    slotProps={{ typography: { fontSize: 13 } }}
                    control={
                      <Checkbox
                        size="small"
                        checked={v.languages.includes(k)}
                        onChange={(e) => { set("languages", e.target.checked ? [...v.languages, k] : v.languages.filter((x) => x !== k)); }}
                      />
                    }
                  />
                ))}
              </Stack>
            </Fld>
          </Box>
          <Stack direction="row" sx={{ gap: "8px", justifyContent: "flex-end" }}>
            <Button variant="outlined" onClick={() => { setV(initial); }}>Discard edits</Button>
            <Button
              variant="contained"
              onClick={() => void onSave({ ...v, starters: v.starters.map((s) => s.trim()).filter((s) => s !== "") })}
            >
              Save to draft
            </Button>
          </Stack>
        </Stack>
      }
      b={
        <>
          <RefCard outlined={false}>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Preview</Typography>
            <Stack direction="row" sx={{ gap: "8px", alignItems: "center" }}>
              <IconBox icon={icon} size={36} />
              <b>{v.name}</b>
            </Stack>
            <Typography sx={{ fontSize: 13, color: "var(--color-text2)" }}>{v.welcome}</Typography>
            <Stack sx={{ gap: "6px" }}>
              {v.starters.filter((s) => s.trim() !== "").slice(0, 3).map((s) => (
                <Box key={s} sx={{ border: "1px solid var(--color-line)", bgcolor: "var(--color-bg)", borderRadius: "18px", p: "6px 12px", fontSize: 13 }}>
                  {s}
                </Box>
              ))}
            </Stack>
          </RefCard>
          <RefCard outlined={false}>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Locked by IT</Typography>
            <Stack sx={{ gap: "6px", fontSize: 13 }}>
              {LOCKED.map((x) => (
                <Stack key={x} direction="row" sx={{ gap: "8px", alignItems: "center" }}>
                  <Icon icon="material-symbols:lock-outline" width={16} />
                  <span>{x}</span>
                </Stack>
              ))}
            </Stack>
          </RefCard>
        </>
      }
    />
  );
};

export default AssistantSetup;
