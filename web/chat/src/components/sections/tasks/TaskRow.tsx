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
  return (
    <Paper
      component={RouterLink}
      to={`/task/${task.id}`}
      elevation={0}
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 1.75,
        p: 2,
        borderRadius: 3,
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
          borderRadius: 1.5,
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
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>{task.title}</Typography>
          <StatusChip tone={taskTone(task.status, task.dueSoon)} label={taskLabel(task.status, task.dueSoon)} />
        </Stack>
        <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
          {task.workflowName} · {task.from}
          {task.runId !== undefined ? ` · ${task.runId}` : ""} · {task.status === "done" ? task.dueAt : `Due ${task.dueAt}`}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
          {task.summary}
        </Typography>
      </Box>
    </Paper>
  );
};

export default TaskRow;
