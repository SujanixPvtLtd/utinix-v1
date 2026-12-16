import { Link as RouterLink } from "react-router";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import StatusChip, { type StatusTone } from "components/common/StatusChip";

export interface AgentRun {
  id: string;
  status: "running" | "waitingForYou" | "completed" | "stopped" | "failed";
  startedAt: string;
  by: string;
  duration?: string;
}

const toneFor: Record<AgentRun["status"], StatusTone> = {
  running: "processing",
  waitingForYou: "warn",
  completed: "ok",
  stopped: "neutral",
  failed: "err",
};

const AgentRuns = ({ runs }: { runs: AgentRun[] }): JSX.Element => (
  <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Run</TableCell>
          <TableCell>Status</TableCell>
          <TableCell>Started</TableCell>
          <TableCell>By</TableCell>
          <TableCell>Duration</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {runs.map((r) => (
          <TableRow
            key={r.id}
            hover
            component={RouterLink}
            to={`/run/${r.id}`}
            sx={{ cursor: "pointer", textDecoration: "none" }}
          >
            <TableCell>{r.id}</TableCell>
            <TableCell>
              <StatusChip
                tone={toneFor[r.status]}
                label={r.status === "waitingForYou" ? "Waiting for you" : r.status}
              />
            </TableCell>
            <TableCell>{r.startedAt}</TableCell>
            <TableCell>{r.by}</TableCell>
            <TableCell>{r.duration ?? "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </Paper>
);

export default AgentRuns;
