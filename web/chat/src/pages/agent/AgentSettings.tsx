import { useState } from "react";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { AgentLevel } from "components/sections/agents/AgentLevelChip";

export interface AgentSettingsValues {
  level: AgentLevel;
  trigger: string;
  limits: { maxSteps: number; maxMinutes: number; maxCostINR: number; maxRecords: number };
}

export interface PlanStep {
  title: string;
  kind: "read" | "check" | "write" | "think";
  tool: string;
  out: string;
}

export interface AgentSettingsProps {
  initial: AgentSettingsValues;
  plan: PlanStep[];
  onSave: (v: AgentSettingsValues) => Promise<void> | void;
}

const AgentSettings = ({ initial, plan, onSave }: AgentSettingsProps): JSX.Element => {
  const [v, setV] = useState(initial);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  return (
    <Stack spacing={3}>
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Behaviour</Typography>
        <Stack spacing={2}>
          <FormControl>
            <InputLabel>Autonomy level</InputLabel>
            <Select
              label="Autonomy level"
              value={v.level}
              onChange={(e) => { setV((s) => ({ ...s, level: e.target.value })); }}
            >
              <MenuItem value={1}>L1 Suggest</MenuItem>
              <MenuItem value={2}>L2 Approve each action</MenuItem>
              <MenuItem value={3}>L3 Approve the plan</MenuItem>
              <MenuItem value={4}>L4 Scheduled within IT limits</MenuItem>
            </Select>
          </FormControl>
          <TextField
            label="Trigger"
            value={v.trigger}
            onChange={(e) => { setV((s) => ({ ...s, trigger: e.target.value })); }}
            placeholder="e.g. every weekday 9 AM, or 'when a new complaint arrives'"
          />
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Limits per run</Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField
            label="Max steps"
            type="number"
            value={v.limits.maxSteps}
            onChange={(e) => { setV((s) => ({ ...s, limits: { ...s.limits, maxSteps: Number(e.target.value) } })); }}
          />
          <TextField
            label="Max minutes"
            type="number"
            value={v.limits.maxMinutes}
            onChange={(e) => { setV((s) => ({ ...s, limits: { ...s.limits, maxMinutes: Number(e.target.value) } })); }}
          />
          <TextField
            label="Max cost (INR)"
            type="number"
            value={v.limits.maxCostINR}
            onChange={(e) => { setV((s) => ({ ...s, limits: { ...s.limits, maxCostINR: Number(e.target.value) } })); }}
          />
          <TextField
            label="Max records touched"
            type="number"
            value={v.limits.maxRecords}
            onChange={(e) => { setV((s) => ({ ...s, limits: { ...s.limits, maxRecords: Number(e.target.value) } })); }}
          />
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Step</TableCell>
              <TableCell>Kind</TableCell>
              <TableCell>Tool</TableCell>
              <TableCell>Expected output</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {plan.map((s, i) => (
              <TableRow key={i}>
                <TableCell>{s.title}</TableCell>
                <TableCell sx={{ textTransform: "capitalize" }}>{s.kind}</TableCell>
                <TableCell>{s.tool}</TableCell>
                <TableCell>{s.out}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
        <Button variant="contained" disabled={!dirty} onClick={() => void onSave(v)}>
          Save
        </Button>
      </Stack>
    </Stack>
  );
};

export default AgentSettings;
