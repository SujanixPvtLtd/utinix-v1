import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import type { ReactNode } from "react";
import { KindBdg } from "components/sections/agents/refUi";

export type StepState = "done" | "running" | "waiting" | "skipped" | "todo";

export interface RunStep {
  title: string;
  kind: "read" | "check" | "write" | "think";
  tool?: string;
  out?: string;
  state: StepState;
}

const Lead = ({ state, n }: { state: StepState; n: number }): JSX.Element => {
  if (state === "done") return <Box sx={{ color: "var(--color-ok-t)", display: "flex" }}><Icon icon="material-symbols:check-rounded" width={18} /></Box>;
  if (state === "running") return <Icon icon="svg-spinners:ring-resize" width={18} />;
  if (state === "waiting") return <Box sx={{ color: "var(--color-warn-t)", display: "flex" }}><Icon icon="material-symbols:schedule-outline-rounded" width={18} /></Box>;
  if (state === "skipped") return <Box sx={{ color: "var(--color-text3)", display: "flex" }}><Icon icon="material-symbols:close-rounded" width={18} /></Box>;
  return <Box sx={{ color: "var(--color-text3)", fontSize: 12, fontWeight: 700, width: 18, textAlign: "center" }}>{n}</Box>;
};

const outText = (s: RunStep): string =>
  s.state === "done" ? (s.out !== undefined && s.out !== "" ? s.out : "Done") : s.state === "running" ? "Working…" : s.state === "waiting" ? "Needs your approval" : s.state === "skipped" ? "Skipped" : "";

const RunStepRow = ({ step, n, children }: { step: RunStep; n: number; children?: ReactNode }): JSX.Element => (
  <Box component="li" sx={{ display: "flex", flexDirection: "column", gap: "2px", py: "12px", borderBottom: "1px solid var(--color-line)", "&:last-child": { borderBottom: 0 } }}>
    <Box sx={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
      <Lead state={step.state} n={n} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ fontSize: 13, fontWeight: step.state === "todo" ? 500 : 700, color: step.state === "todo" ? "var(--color-text3)" : "text.primary" }}>
          {step.title}
        </Box>
        {step.tool !== undefined && <Box sx={{ fontSize: 12, color: "text.secondary" }}>{step.tool}</Box>}
      </Box>
      <KindBdg kind={step.kind} icon={false} />
      <Box sx={{ width: 150, textAlign: "right", fontSize: 12, color: "text.secondary" }}>{outText(step)}</Box>
    </Box>
    {children}
  </Box>
);

export default RunStepRow;
