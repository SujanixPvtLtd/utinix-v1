import { useState } from "react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import StatusChip from "components/common/StatusChip";

export interface AsstTest {
  id: string;
  question: string;
  goodAnswer: string;
  result: "pass" | "fail" | "running" | null;
}

export interface AssistantTestsProps {
  tests: AsstTest[];
  passPct: number;
  threshold: number;
  onAdd: (question: string, goodAnswer: string) => Promise<void> | void;
  onDelete: (id: string) => void;
  onRun: () => Promise<void> | void;
}

const AssistantTests = ({
  tests,
  passPct,
  threshold,
  onAdd,
  onDelete,
  onRun,
}: AssistantTestsProps): JSX.Element => {
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [running, setRunning] = useState(false);

  const submitAdd = async (): Promise<void> => {
    if (q.trim() === "" || a.trim() === "") return;
    await onAdd(q, a);
    setQ("");
    setA("");
  };

  const run = async (): Promise<void> => {
    setRunning(true);
    try {
      await onRun();
    } finally {
      setRunning(false);
    }
  };

  const gatePass = passPct >= threshold;

  return (
    <Stack spacing={3}>
      <Paper
        elevation={0}
        sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)", display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}
      >
        <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>
          Draft tests: {passPct}% passing (gate ≥ {threshold}%)
        </Typography>
        <StatusChip tone={gatePass ? "ok" : "warn"} label={gatePass ? "Gate pass" : "Below gate"} />
        <Button variant="contained" onClick={() => void run()} disabled={running}>
          {running ? "Running…" : "Run on draft"}
        </Button>
      </Paper>

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Add a test</Typography>
        <Stack spacing={1.5}>
          <TextField label="Question" value={q} onChange={(e) => { setQ(e.target.value); }} />
          <TextField
            label="Good answer"
            value={a}
            onChange={(e) => { setA(e.target.value); }}
            multiline
            minRows={2}
          />
          <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
            <Button variant="contained" onClick={() => void submitAdd()}>Add test</Button>
          </Stack>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Question</TableCell>
              <TableCell>Good answer</TableCell>
              <TableCell>Last result</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {tests.map((t) => (
              <TableRow key={t.id} hover>
                <TableCell>{t.question}</TableCell>
                <TableCell>{t.goodAnswer}</TableCell>
                <TableCell>
                  {t.result === "pass" && <StatusChip tone="ok" label="Pass" />}
                  {t.result === "fail" && <StatusChip tone="err" label="Fail" />}
                  {t.result === "running" && <StatusChip tone="warn" label="Running" />}
                  {t.result === null && <StatusChip tone="neutral" label="Not run" />}
                </TableCell>
                <TableCell align="right">
                  <IconButton size="small" onClick={() => { onDelete(t.id); }} aria-label="Delete">
                    <Icon icon="material-symbols:delete-outline-rounded" width={18} />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Stack>
  );
};

export default AssistantTests;
