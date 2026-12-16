import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export type StepState = "done" | "running" | "waiting" | "skipped" | "todo";

export interface RunStep {
  title: string;
  kind: "read" | "check" | "write" | "think";
  tool?: string;
  out?: string;
  state: StepState;
}

const iconFor: Record<StepState, string> = {
  done: "material-symbols:check-circle-rounded",
  running: "material-symbols:progress-activity",
  waiting: "material-symbols:pause-circle-rounded",
  skipped: "material-symbols:do-not-disturb-on-outline-rounded",
  todo: "material-symbols:radio-button-unchecked-rounded",
};
const toneFor: Record<StepState, string> = {
  done: "var(--color-ok-t)",
  running: "var(--color-primary-t)",
  waiting: "var(--color-warn-t)",
  skipped: "var(--color-text3)",
  todo: "var(--color-text3)",
};

const RunStepRow = ({ step }: { step: RunStep }): JSX.Element => (
  <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start", py: 1.25 }}>
    <Icon icon={iconFor[step.state]} width={22} color={toneFor[step.state]} />
    <Stack sx={{ flex: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: 500 }}>
        {step.title}
        <Box
          component="span"
          sx={{ ml: 1, fontSize: 11, fontWeight: 500, color: toneFor[step.state], textTransform: "uppercase", letterSpacing: 0.4 }}
        >
          {step.kind}
        </Box>
      </Typography>
      {step.out !== undefined && (
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {step.out}
        </Typography>
      )}
      {step.tool !== undefined && (
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          via {step.tool}
        </Typography>
      )}
    </Stack>
  </Stack>
);

export default RunStepRow;
