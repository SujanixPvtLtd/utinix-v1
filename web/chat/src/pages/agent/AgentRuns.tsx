import { useNavigate } from "react-router";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import StatusChip from "components/common/StatusChip";
import { runLabel, runTone } from "components/sections/agents/runStatus";
import { paths } from "routes/paths";
import type { RunSummary } from "services/api/agents";

const AgentRuns = ({ runs }: { runs: RunSummary[] }): JSX.Element => {
  const navigate = useNavigate();
  return (
  <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Run</TableCell>
          <TableCell>Started</TableCell>
          <TableCell>By</TableCell>
          <TableCell>Cost</TableCell>
          <TableCell>Status</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {runs.map((r) => (
          <TableRow
            key={r.id}
            hover
            onClick={() => {
              void navigate(paths.run(r.id));
            }}
            sx={{ cursor: "pointer", textDecoration: "none" }}
          >
            <TableCell>
              {r.id.toUpperCase()} {r.test && <StatusChip tone="neutral" label="Test" />}
            </TableCell>
            <TableCell>{r.startedAt}</TableCell>
            <TableCell>{r.by}</TableCell>
            <TableCell>Rs {r.costINR}</TableCell>
            <TableCell>
              <StatusChip tone={runTone(r.status)} label={runLabel(r.status)} />
            </TableCell>
          </TableRow>
        ))}
        {runs.length === 0 && (
          <TableRow>
            <TableCell colSpan={5} sx={{ color: "text.secondary" }}>
              No runs yet. Try a test run on sample data.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  </Paper>
  );
};

export default AgentRuns;
