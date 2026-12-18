import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface WorkflowStep {
  name: string;
  type: "trigger" | "system" | "ai" | "agent" | "approval" | "task" | "notify" | "wait" | "condition";
  state: "done" | "current" | "todo";
}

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
  <Box sx={{ display: "flex", overflowX: "auto", pt: "2px", pb: "4px" }}>
    {steps.map((s, i) => (
      <Box key={s.name} sx={{ display: "flex", gap: "8px", alignItems: "flex-start", flex: "1 0 150px", position: "relative", pr: "12px" }}>
        <Box
          sx={{
            width: 22,
            height: 22,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            bgcolor: bgFor[s.state],
            color: fgFor[s.state],
            flex: "none",
            zIndex: 1,
          }}
        >
          {s.state !== "todo" && (
            <Icon icon={s.state === "done" ? "material-symbols:check-rounded" : "material-symbols:schedule-outline-rounded"} width={14} />
          )}
        </Box>
        {i < steps.length - 1 && (
          <Box aria-hidden sx={{ position: "absolute", left: 26, right: 4, top: 10, height: 2, bgcolor: "var(--color-line2)" }} />
        )}
        <Stack sx={{ minWidth: 0, pt: "24px", ml: "-30px" }}>
          <Typography sx={{ fontWeight: 700, fontSize: 12, lineHeight: 1.4, color: s.state === "todo" ? "var(--color-text3)" : "text.primary" }}>
            {s.name}
          </Typography>
          <Typography sx={{ fontSize: 12, color: "var(--color-text3)", lineHeight: 1.4 }}>
            {labelFor[s.type]}
          </Typography>
        </Stack>
      </Box>
    ))}
  </Box>
);

export default TaskStepperBar;
