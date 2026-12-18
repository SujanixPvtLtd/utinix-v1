import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import { Bdg, type BdgTone } from "components/sections/assistants/ui";
import type { RunStatus } from "services/api/agents";
import { runLabel } from "components/sections/agents/runStatus";

export const RunPill = ({ status }: { status: RunStatus }): JSX.Element => {
  const tone: BdgTone =
    status === "completed" ? "ok" : status === "waitingForYou" ? "warn" : status === "running" ? "sec" : "err";
  return (
    <Bdg tone={tone}>
      {status === "running" && <Icon icon="svg-spinners:ring-resize" width={10} />}
      {runLabel(status)}
    </Bdg>
  );
};

export type StepKind = "read" | "check" | "write" | "think";
const kinds: Record<StepKind, { icon: string; label: string; tone: BdgTone }> = {
  read: { icon: "material-symbols:database-outline", label: "Read", tone: "neutral" },
  check: { icon: "material-symbols:shield-outline-rounded", label: "Check", tone: "ok" },
  write: { icon: "material-symbols:arrow-upward-rounded", label: "Change", tone: "warn" },
  think: { icon: "material-symbols:lightbulb-outline-rounded", label: "Draft", tone: "sec" },
};
export const KindBdg = ({ kind, icon = true }: { kind: StepKind; icon?: boolean }): JSX.Element => (
  <Bdg tone={kinds[kind].tone} {...(icon ? { icon: kinds[kind].icon } : {})}>
    {kinds[kind].label}
  </Bdg>
);

export const AgentIcon = ({ size = 40 }: { size?: number }): JSX.Element => (
  <Box
    sx={{
      width: size,
      height: size,
      borderRadius: "10px",
      flex: "none",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      bgcolor: "var(--color-secondary-l)",
      color: "var(--color-secondary-t)",
    }}
  >
    <Icon icon="material-symbols:smart-toy-outline-rounded" width={size > 36 ? 22 : 18} />
  </Box>
);

/** Thin progress bar (.bar): 6px, line2 track, primary fill */
export const Bar = ({ pct }: { pct: number }): JSX.Element => (
  <Box sx={{ height: 6, borderRadius: "3px", bgcolor: "var(--color-line2)", overflow: "hidden", flexGrow: 1, flexShrink: 0 }}>
    <Box sx={{ height: "100%", width: `${String(Math.min(100, pct))}%`, bgcolor: "var(--color-primary)", borderRadius: "3px" }} />
  </Box>
);

/** .tw + .tbl: bordered rounded wrapper, header on bg2, 14px cells with 11/14 padding */
export const tableSx = {
  border: "1px solid var(--color-line)",
  borderRadius: "12px",
  overflowX: "auto",
  "& table": { width: "100%", borderCollapse: "separate", borderSpacing: 0, fontSize: 14 },
  "& th, & td": { p: "11px 14px", borderBottom: "1px solid var(--color-line)", textAlign: "left", verticalAlign: "middle", fontSize: 14 },
  "& thead th": { bgcolor: "var(--color-bg2)", fontWeight: 600, fontSize: 13, color: "var(--color-text2)", whiteSpace: "nowrap" },
  "& tbody tr:last-child td, & tbody tr:last-child th": { borderBottom: 0 },
  "& tbody th": { fontWeight: 500 },
  "& tbody tr.click": { cursor: "pointer" },
  "& tbody tr.click:hover td, & tbody tr.click:hover th": { bgcolor: "var(--color-bg2)" },
} as const;
