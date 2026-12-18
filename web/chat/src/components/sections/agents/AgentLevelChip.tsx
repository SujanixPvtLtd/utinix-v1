import Tooltip from "@mui/material/Tooltip";
import { Bdg } from "components/sections/assistants/ui";

export type AgentLevel = 1 | 2 | 3 | 4;

const labels: Record<AgentLevel, string> = {
  1: "Suggest",
  2: "Approve each action",
  3: "Approve the plan",
  4: "Scheduled, within limits",
};

export const levelHelp: Record<AgentLevel, string> = {
  1: "Plans and drafts each step. You do every step.",
  2: "Reads and drafts on its own. Every change waits for you.",
  3: "You approve the plan once. Reads and low-risk steps run; anything else stops and asks.",
  4: "Runs on a schedule inside limits IT sets. Exceptions come to you.",
};

export const levelName = (l: AgentLevel): string => labels[l];

const AgentLevelChip = ({ level }: { level: AgentLevel }): JSX.Element => (
  <Tooltip title={levelHelp[level]}>
    <span>
      <Bdg tone={level >= 3 ? "sec" : "pri"}>
        L{level} · {labels[level]}
      </Bdg>
    </span>
  </Tooltip>
);

export default AgentLevelChip;
