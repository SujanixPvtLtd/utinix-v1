import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Radio from "@mui/material/Radio";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { levelHelp, levelName, type AgentLevel } from "components/sections/agents/AgentLevelChip";
import { Fld, RefCard } from "components/sections/assistants/ui";

export interface AgentSettingsValues {
  level: AgentLevel;
  trigger: string;
  limits: { maxSteps: number; maxMinutes: number; maxCostINR: number; maxRecords: number };
}

export interface AgentSettingsProps {
  initial: AgentSettingsValues;
  dept: string;
  onSave: (v: AgentSettingsValues) => Promise<void> | void;
}

const TRIGGERS = [
  "Every Monday, 9:00",
  "Every day, 8:30",
  "1st of every month",
  "2nd working day of the month",
  "When a delivery date passes",
  "Only when I start it",
];

const LIMITS: Array<[keyof AgentSettingsValues["limits"], string]> = [
  ["maxSteps", "Max steps"],
  ["maxMinutes", "Max minutes"],
  ["maxCostINR", "Max cost (₹)"],
  ["maxRecords", "Max records"],
];

const AgentSettings = ({ initial, dept, onSave }: AgentSettingsProps): JSX.Element => {
  const [v, setV] = useState(initial);
  const triggers = TRIGGERS.includes(initial.trigger) ? TRIGGERS : [initial.trigger, ...TRIGGERS];

  return (
    <Stack sx={{ gap: "18px", maxWidth: 720 }}>
      <Stack sx={{ gap: 1 }}>
        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Autonomy level</Typography>
        {([1, 2, 3, 4] as const).map((l) => {
          const locked = l > 3 && dept !== "Billing Operations";
          return (
            <RefCard
              key={l}
              component="label"
              sx={{ flexDirection: "row", alignItems: "center", p: "12px 14px", gap: "10px", cursor: "pointer", opacity: locked ? 0.55 : 1 }}
            >
              <Radio
                size="small"
                name="agl"
                value={l}
                checked={v.level === l}
                disabled={locked}
                onChange={() => { setV((s) => ({ ...s, level: l })); }}
                sx={{ p: 0.5 }}
              />
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 700, display: "block" }}>
                  Level {l} · {levelName(l)}
                </Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{levelHelp[l]}</Typography>
              </Box>
              {locked && <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Not allowed for this department</Typography>}
            </RefCard>
          );
        })}
        <Typography sx={{ fontSize: 12.5, color: "var(--color-text3)" }}>
          Moving above level 2 needs IT approval and a clean test record.
        </Typography>
      </Stack>

      <Fld label="Runs" htmlFor="ags1">
        <TextField id="ags1" select size="small" value={v.trigger} onChange={(e) => { setV((s) => ({ ...s, trigger: e.target.value })); }} sx={{ maxWidth: 350 }}>
          {triggers.map((o) => (
            <MenuItem key={o} value={o}>{o}</MenuItem>
          ))}
        </TextField>
      </Fld>

      <Box sx={{ display: "grid", gap: "16px", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" } }}>
        {LIMITS.map(([k, label], i) => (
          <Fld key={k} label={label} htmlFor={`agl${String(i)}`}>
            <TextField
              id={`agl${String(i)}`}
              type="number"
              size="small"
              value={v.limits[k]}
              onChange={(e) => { setV((s) => ({ ...s, limits: { ...s.limits, [k]: Number(e.target.value) } })); }}
            />
          </Fld>
        ))}
      </Box>

      <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
        <Button variant="contained" onClick={() => void onSave(v)}>
          Save
        </Button>
      </Stack>
    </Stack>
  );
};

export default AgentSettings;
