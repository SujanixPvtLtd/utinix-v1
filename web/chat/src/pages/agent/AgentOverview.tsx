import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import StatusChip, { type StatusTone } from "components/common/StatusChip";
import type { AgentDetail, AgentPlanStep } from "services/api/agents";

export interface AgentOverviewProps {
  agent: AgentDetail;
}

const kindLabel: Record<AgentPlanStep["kind"], string> = {
  read: "Read",
  check: "Check",
  write: "Change",
  think: "Draft",
};
const kindTone: Record<AgentPlanStep["kind"], StatusTone> = {
  read: "neutral",
  check: "ok",
  write: "warn",
  think: "review",
};

const AgentOverview = ({ agent }: AgentOverviewProps): JSX.Element => (
  <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" }, alignItems: "start" }}>
    <Stack spacing={3}>
      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>What it does</Typography>
        <Typography>{agent.desc}</Typography>
      </Paper>

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Plan</Typography>
        <Stack component="ol" spacing={1} sx={{ m: 0, pl: 2.5 }}>
          {agent.plan.map((s, i) => (
            <li key={i}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Typography variant="body2" sx={{ flex: 1, minWidth: 200 }}>{s.title}</Typography>
                <StatusChip tone={kindTone[s.kind]} label={kindLabel[s.kind]} />
                <Typography variant="caption" sx={{ color: "text.secondary", width: 170 }}>{s.tool}</Typography>
              </Stack>
            </li>
          ))}
        </Stack>
        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1.5 }}>
          Change steps stop for approval{agent.level >= 3 ? " unless they are in the approved plan and low-risk" : ""}.
        </Typography>
      </Paper>

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Tools and access</Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>System</TableCell>
              <TableCell>Can</TableCell>
              <TableCell>Needs approval</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {agent.tools.map((t) => (
              <TableRow key={t.system}>
                <TableCell>{t.system}</TableCell>
                <TableCell>{t.action}</TableCell>
                <TableCell>{t.permitted}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Stack>

    <Stack spacing={2}>
      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Limits per run</Typography>
        <KV k="Steps" v={String(agent.limits.maxSteps)} />
        <KV k="Time" v={`${String(agent.limits.maxMinutes)} min`} />
        <KV k="Cost" v={`Rs ${String(agent.limits.maxCostINR)}`} />
        <KV k="Records" v={agent.limits.maxRecords === 0 ? "-" : agent.limits.maxRecords.toLocaleString("en-IN")} />
        <KV k="Runs as" v={agent.ownerName} />
      </Paper>
      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Track record</Typography>
        <KV k="Runs" v={String(agent.runs)} />
        <KV k="Finished cleanly" v={agent.runs === 0 ? "-" : `${String(agent.ok)}%`} />
        <KV k="Time saved" v={agent.savedText} />
      </Paper>
      <Paper elevation={0} sx={{ p: 2, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          It can never release payments, disconnect consumers, delete records, email outside the organisation or touch grid
          systems.
        </Typography>
      </Paper>
    </Stack>
  </Box>
);

const KV = ({ k, v }: { k: string; v: string }): JSX.Element => (
  <Stack direction="row" sx={{ justifyContent: "space-between", py: 0.5 }}>
    <Typography variant="body2" sx={{ color: "text.secondary" }}>{k}</Typography>
    <Typography variant="body2">{v}</Typography>
  </Stack>
);

export default AgentOverview;
