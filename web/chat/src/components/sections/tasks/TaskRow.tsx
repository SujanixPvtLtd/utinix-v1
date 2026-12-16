import { Link as RouterLink } from "react-router";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import StatusChip, { type StatusTone } from "components/common/StatusChip";

export interface TaskRowData {
  id: string;
  title: string;
  kind: "approval" | "input";
  workflowName: string;
  from: string;
  dueAt: string;
  dueSoon?: boolean;
  summary: string;
  status: "todo" | "done";
}

const toneFor = (status: TaskRowData["status"], dueSoon?: boolean): StatusTone => {
  if (status === "done") return "ok";
  if (dueSoon === true) return "warn";
  return "neutral";
};

const TaskRow = ({ task }: { task: TaskRowData }): JSX.Element => (
  <Paper
    component={RouterLink}
    to={`/task/${task.id}`}
    elevation={0}
    sx={{
      display: "flex",
      flexDirection: "column",
      gap: 0.5,
      p: 2,
      borderRadius: 2,
      bgcolor: "var(--color-surface)",
      border: "1px solid var(--color-line)",
      textDecoration: "none",
      color: "var(--color-text)",
      "&:hover": { borderColor: "var(--color-line2)" },
    }}
  >
    <Stack direction="row" alignItems="center" spacing={1.5}>
      <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>{task.title}</Typography>
      <StatusChip
        tone={toneFor(task.status, task.dueSoon)}
        label={task.status === "done" ? "Done" : task.dueSoon === true ? "Due soon" : "To do"}
      />
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {task.dueAt}
      </Typography>
    </Stack>
    <Typography variant="caption" sx={{ color: "text.secondary" }}>
      {task.workflowName} · from {task.from} · {task.kind === "approval" ? "Approval" : "Input needed"}
    </Typography>
    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
      {task.summary}
    </Typography>
  </Paper>
);

export default TaskRow;
