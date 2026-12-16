import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AgentLevelChip, { type AgentLevel } from "components/sections/agents/AgentLevelChip";
import RunStepRow, { type RunStep } from "components/sections/agents/RunStepRow";

export interface AgentOverviewProps {
  name: string;
  dept: string;
  desc: string;
  level: AgentLevel;
  trigger: string;
  plan: RunStep[];
  limits: {
    maxSteps: number;
    maxMinutes: number;
    maxCostINR: number;
    maxRecords: number;
  };
}

const AgentOverview = ({ name, dept, desc, level, trigger, plan, limits }: AgentOverviewProps): JSX.Element => (
  <Stack spacing={3}>
    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 1 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, flex: 1 }}>{name}</Typography>
        <AgentLevelChip level={level} />
      </Stack>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>{dept}</Typography>
      <Typography sx={{ mt: 2 }}>{desc}</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
        Trigger: <b>{trigger}</b>
      </Typography>
    </Paper>

    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Plan</Typography>
      {plan.map((s, i) => (
        <RunStepRow key={i} step={s} />
      ))}
    </Paper>

    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Limits per run</Typography>
      <Stack direction="row" spacing={3} sx={{ flexWrap: "wrap", gap: 2 }}>
        <L label="Max steps" value={String(limits.maxSteps)} />
        <L label="Max minutes" value={String(limits.maxMinutes)} />
        <L label="Max cost" value={`₹${limits.maxCostINR}`} />
        <L label="Max records touched" value={String(limits.maxRecords)} />
      </Stack>
    </Paper>
  </Stack>
);

const L = ({ label, value }: { label: string; value: string }): JSX.Element => (
  <Stack>
    <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase" }}>
      {label}
    </Typography>
    <Typography sx={{ fontWeight: 600 }}>{value}</Typography>
  </Stack>
);

export default AgentOverview;
