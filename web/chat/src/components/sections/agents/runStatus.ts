import type { StatusTone } from "components/common/StatusChip";
import type { RunStatus } from "services/api/agents";

export const runTone = (s: RunStatus): StatusTone =>
  s === "completed" ? "ok" : s === "failed" ? "err" : s === "waitingForYou" ? "warn" : s === "stopped" ? "neutral" : "processing";

export const runLabel = (s: RunStatus): string =>
  s === "waitingForYou" ? "Waiting for you" : s.charAt(0).toUpperCase() + s.slice(1);
