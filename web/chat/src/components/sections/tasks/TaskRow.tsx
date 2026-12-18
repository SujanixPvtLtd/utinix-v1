import { Link as RouterLink } from "react-router";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import StatusChip, { type StatusTone } from "components/common/StatusChip";

export interface TaskRowData {
  id: string;
  title: string;
  kind: "approval" | "input";
  workflowName: string;
  runId?: string;
  from: string;
  dueAt: string;
  dueSoon?: boolean;
  summary: string;
  status: "todo" | "done";
}

export const taskTone = (status: TaskRowData["status"], dueSoon?: boolean): StatusTone => {
  if (status === "done") return "ok";
  if (dueSoon === true) return "err";
  return "warn";
};

export const taskLabel = (status: TaskRowData["status"], dueSoon?: boolean): string =>
  status === "done" ? "Done" : dueSoon === true ? "Due today" : "To do";

const TaskRow = ({ task }: { task: TaskRowData }): JSX.Element => {
  const approval = task.kind === "approval";
  const done = task.status === "done";
  return (
    <Paper
      component={RouterLink}
      to={`/task/${task.id}`}
      elevation={0}
      sx={{
        display: "flex",
        alignItems: "flex-start",
        flexWrap: "wrap",
        gap: "14px",
        p: "18px",
        borderRadius: "14px",
        bgcolor: "var(--color-surface)",
        border: "1px solid var(--color-line)",
        textDecoration: "none",
        color: "var(--color-text)",
        "&:hover": { borderColor: "var(--color-line2)" },
      }}
    >
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: "10px",
          flex: "none",
          display: "grid",
          placeItems: "center",
          bgcolor: approval ? "var(--color-warn-l)" : "var(--color-secondary-l)",
          color: approval ? "var(--color-warn-t)" : "var(--color-secondary-t)",
        }}
      >
        <Icon
          icon={approval ? "material-symbols:check-rounded" : "material-symbols:edit-outline-rounded"}
          width={20}
        />
      </Box>
      <Box sx={{ flex: 1, minWidth: 220 }}>
        <Typography sx={{ fontWeight: 700, display: "block", fontSize: 15 }}>{task.title}</Typography>
        <Typography sx={{ color: "text.secondary", display: "block", fontSize: 12 }}>
          {task.workflowName} · {task.from}
          {task.runId !== undefined && !done ? ` · ${task.runId}` : ""}
        </Typography>
        <Typography sx={{ display: "block", mt: "4px", fontSize: 13, ...(done && { color: "text.secondary", fontSize: 12 }) }}>
          {task.summary}
        </Typography>
      </Box>
      <Stack spacing="4px" sx={{ alignItems: "flex-end" }}>
        <StatusChip tone={taskTone(task.status, task.dueSoon)} label={taskLabel(task.status, task.dueSoon)} />
        {!done && <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Due {task.dueAt}</Typography>}
      </Stack>
    </Paper>
  );
};

export default TaskRow;
