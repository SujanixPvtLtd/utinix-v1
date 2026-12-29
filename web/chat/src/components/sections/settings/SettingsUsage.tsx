import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CapacityBar from "components/common/CapacityBar";

import type { Usage, UsageCell } from "services/api/types";

const ROWS = [
  { key: "messages", label: "Questions asked" },
  { key: "research", label: "Research runs" },
  { key: "files", label: "Files uploaded" },
] as const;

// "Since 1 Dec": the period the server counted (its own month, India time).
const sinceLabel = (since: string | undefined): string | undefined =>
  since === undefined
    ? undefined
    : new Date(since).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

const UsageRow = ({ label, cell }: { label: string; cell: UsageCell }): JSX.Element =>
  cell.limit === undefined ? (
    <Stack direction="row" justifyContent="space-between">
      <Typography variant="body2">{label}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>{cell.used}</Typography>
    </Stack>
  ) : (
    <CapacityBar label={label} usedPct={(cell.used / cell.limit) * 100} detailText={`${String(cell.used)} / ${String(cell.limit)}`} />
  );

// Information only: a row the server does not count is not shown, and a count with no limit is
// a plain number. Asking for more is offered only where a limit exists.
const SettingsUsage = ({
  usage,
  onRequestHigher,
}: {
  usage: Usage;
  onRequestHigher: (kind: "messages" | "research" | "model") => void;
}): JSX.Element => {
  const since = sinceLabel(usage.since);
  const rows = ROWS.flatMap((r) => {
    const cell = usage[r.key];
    return cell === undefined ? [] : [{ ...r, cell }];
  });
  return (
    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: since === undefined ? 2 : 0 }}>Usage</Typography>
      {since !== undefined && (
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>Since {since}</Typography>
      )}
      <Stack spacing={2}>
        {rows.length === 0 && <Typography variant="body2" sx={{ color: "text.secondary" }}>No usage yet.</Typography>}
        {rows.map((r) => <UsageRow key={r.key} label={r.label} cell={r.cell} />)}
      </Stack>
      {usage.topAssistantId !== undefined && (
        <Typography variant="body2" sx={{ color: "text.secondary", mt: 3 }}>
          Top assistant this quarter: <b>{usage.topAssistantId}</b>
        </Typography>
      )}
      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        {usage.messages?.limit !== undefined && (
          <Button variant="outlined" onClick={() => { onRequestHigher("messages"); }}>Ask for higher message limit</Button>
        )}
        {usage.research?.limit !== undefined && (
          <Button variant="outlined" onClick={() => { onRequestHigher("research"); }}>Ask for more research runs</Button>
        )}
      </Stack>
    </Paper>
  );
};

export default SettingsUsage;
