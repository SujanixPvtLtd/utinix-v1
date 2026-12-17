import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";

export type AgentLevel = 1 | 2 | 3 | 4;

const labels: Record<AgentLevel, string> = {
  1: "L1 Suggest",
  2: "L2 Approve each",
  3: "L3 Approve plan",
  4: "L4 Scheduled",
};

const descriptions: Record<AgentLevel, string> = {
  1: "The agent only suggests. A human always runs the action.",
  2: "Every action, including reads, is approved by a human.",
  3: "The human approves the plan. Reads and low-risk steps run on their own.",
  4: "Runs on a schedule within IT limits. Big batches still wait for approval.",
};

const bgFor: Record<AgentLevel, string> = {
  1: "var(--color-bg3)",
  2: "var(--color-warn-l)",
  3: "var(--color-primary-l)",
  4: "var(--color-ok-l)",
};
const fgFor: Record<AgentLevel, string> = {
  1: "var(--color-text2)",
  2: "var(--color-warn-t)",
  3: "var(--color-primary-t)",
  4: "var(--color-ok-t)",
};

const AgentLevelChip = ({ level }: { level: AgentLevel }): JSX.Element => (
  <Tooltip title={descriptions[level]}>
    <Chip
      label={labels[level]}
      size="small"
      sx={{
        bgcolor: bgFor[level],
        color: fgFor[level],
        fontWeight: 600,
        borderRadius: 999,
      }}
    />
  </Tooltip>
);

export default AgentLevelChip;
