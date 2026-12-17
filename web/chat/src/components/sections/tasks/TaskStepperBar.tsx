import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface WorkflowStep {
  name: string;
  type: "trigger" | "system" | "ai" | "agent" | "approval" | "task" | "notify" | "wait" | "condition";
  state: "done" | "current" | "todo";
}

const iconFor: Record<WorkflowStep["type"], string> = {
  trigger: "material-symbols:bolt-rounded",
  system: "material-symbols:settings-rounded",
  ai: "material-symbols:smart-toy-outline-rounded",
  agent: "material-symbols:robot-rounded",
  approval: "material-symbols:verified-user-outline-rounded",
  task: "material-symbols:task-outline-rounded",
  notify: "material-symbols:notifications-outline-rounded",
  wait: "material-symbols:schedule-rounded",
  condition: "material-symbols:fork-right-rounded",
};

const labelFor: Record<WorkflowStep["type"], string> = {
  trigger: "Trigger",
  system: "System action",
  ai: "AI step",
  agent: "Agent",
  approval: "Approval",
  task: "Task",
  notify: "Notify",
  wait: "Wait",
  condition: "Condition",
};

const bgFor: Record<WorkflowStep["state"], string> = {
  done: "var(--color-ok-l)",
  current: "var(--color-warn-l)",
  todo: "var(--color-bg3)",
};
const fgFor: Record<WorkflowStep["state"], string> = {
  done: "var(--color-ok-t)",
  current: "var(--color-warn-t)",
  todo: "var(--color-text3)",
};

const TaskStepperBar = ({ steps }: { steps: WorkflowStep[] }): JSX.Element => (
  <Stack direction="row" spacing={0} sx={{ overflowX: "auto", py: 1 }}>
    {steps.map((s, i) => (
      <Stack key={i} direction="row" spacing={1} sx={{ alignItems: "center", pr: 1.5, flex: "1 0 180px" }}>
        <Box
          sx={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            bgcolor: bgFor[s.state],
            color: fgFor[s.state],
            flex: "none",
          }}
        >
          <Icon
            icon={
              s.state === "done"
                ? "material-symbols:check-rounded"
                : s.state === "current"
                  ? "material-symbols:schedule-rounded"
                  : iconFor[s.type]
            }
            width={16}
          />
        </Box>
        <Stack sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 500, color: s.state === "todo" ? "text.secondary" : "text.primary" }} noWrap>
            {s.name}
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {labelFor[s.type]}
          </Typography>
        </Stack>
      </Stack>
    ))}
  </Stack>
);

export default TaskStepperBar;
