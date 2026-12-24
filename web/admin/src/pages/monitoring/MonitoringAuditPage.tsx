// Monitoring & audit › Audit log (/monitoring/audit). Live: listAuditEvents, getSiemStatus and
// exportAuditEvents (contracts/openapi/admin.yaml). Auditors and security admins only; the server
// answers 403 to everyone else. Rows carry codes and ids, never message text (I-1), and who acted
// is a name the server worked out: no hash or user id reaches the browser.
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router";
import { exportAuditEvents, getSiemStatus, listAuditEvents, type AuditDays, type AuditRow } from "../../api/live/monitoring";
import type { Column } from "../../components";
import { DataTable, Inline, PageHeader, RichCell, Section, StatusChip, Text, useNotify } from "../../components";

const PAGE = 50;
const RANGES: { days: AuditDays; label: string }[] = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 180, label: "Last 180 days" },
];

/** Success is the normal case and gets no chip. */
const OUTCOME: Record<AuditRow["outcome"], string | undefined> = { success: undefined, denied: "Denied", failure: "Failed" };

/** The event code; an event that belongs to a request links to its trace. */
function EventCell({ row }: { row: AuditRow }) {
  const outcome = OUTCOME[row.outcome];
  return (
    <Inline>
      {row.requestId ? (
        // Body-coloured and underlined: the brand red fails 4.5:1 on the dark table (axe).
        <Link component={RouterLink} to={`/monitoring/traces?request=${encodeURIComponent(row.requestId)}`} color="inherit" underline="always" sx={{ fontFamily: "ui-monospace, monospace", fontSize: 12.5 }}>{row.event}</Link>
      ) : <RichCell text={row.event} code />}
      {outcome ? <StatusChip label={outcome} tone="err" /> : null}
    </Inline>
  );
}

const columns: Column<AuditRow>[] = [
  { label: "Time", width: "13%", render: (r) => <RichCell text={r.time} /> },
  { label: "Actor", width: "20%", render: (r) => r.actorKind === "user" ? <RichCell text={r.actor} person={r.actor} /> : <RichCell text={r.actor} /> },
  { label: "Event", width: "22%", render: (r) => <EventCell row={r} /> },
  { label: "Target", width: "33%", render: (r) => <RichCell text={r.target} /> },
  { label: "IP", width: "12%", render: (r) => <RichCell note={r.ip} /> },
];

/** Waits for typing to pause before searching, so each key press is not a request. */
function useSettled(value: string, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => { setSettled(value); }, ms);
    return () => { clearTimeout(t); };
  }, [value, ms]);
  return settled;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function MonitoringAuditPage() {
  const notify = useNotify();
  const [text, setText] = useState("");
  const q = useSettled(text).trim();
  const [days, setDays] = useState<AuditDays>(7);
  // Older pages are reached by cursor; the stack lets "Newer" step back. It belongs to one search
  // and range, so changing either starts again from the newest rows.
  const filter = `${String(days)}|${q}`;
  const [paging, setPaging] = useState<{ filter: string; cursors: string[] }>({ filter, cursors: [] });
  const cursors = paging.filter === filter ? paging.cursors : [];
  const setCursors = (next: string[]) => { setPaging({ filter, cursors: next }); };
  const cursor = cursors.at(-1);

  const query = useQuery({
    queryKey: ["monitoring.audit", q, days, cursor],
    queryFn: () => listAuditEvents({ q, days, limit: PAGE, cursor }),
    placeholderData: keepPreviousData,
  });
  const siem = useMutation({
    mutationFn: getSiemStatus,
    onSuccess: (s) => { notify(s.message, s.ok ? "success" : "error"); },
    onError: (e) => { notify(e.message, "error"); },
  });
  const exporting = useMutation({
    mutationFn: () => exportAuditEvents({ q, days }),
    onSuccess: ({ blob, filename }) => { download(blob, filename); notify(`Downloaded ${filename}. The export is recorded in the audit log.`); },
    onError: (e) => { notify(e.message, "error"); },
  });

  const total = query.data
    ? `${query.data.total.toLocaleString("en-IN")}${query.data.totalCapped ? "+" : ""} ${query.data.total === 1 ? "event" : "events"}`
    : "";
  const next = query.data?.nextCursor;
  return (
    <Section>
      <PageHeader
        title="Audit log"
        subtitle="Every sign-in, admin change, tool call and decision. Kept 180 days in India, clocks synced to NIC time, sent to your security monitoring."
        actions={
          <>
            <Button variant="outlined" loading={siem.isPending} onClick={() => { siem.mutate(); }}>SIEM status</Button>
            <Button variant="contained" loading={exporting.isPending} onClick={() => { exporting.mutate(); }}>Export</Button>
          </>
        }
      />
      <Inline>
        <TextField
          size="small"
          value={text}
          placeholder="Search actor, event or target"
          onChange={(e) => { setText(e.target.value.slice(0, 80)); }}
          slotProps={{ htmlInput: { "aria-label": "Search actor, event or target", maxLength: 80 } }}
          sx={{ flex: "1 1 260px", "& .MuiOutlinedInput-root": { borderRadius: "20px", bgcolor: "action.selected" }, "& .MuiOutlinedInput-notchedOutline": { border: 0 } }}
        />
        <TextField select size="small" value={days} onChange={(e) => { setDays(Number(e.target.value) as AuditDays); }} slotProps={{ htmlInput: { "aria-label": "Range" } }} sx={{ minWidth: 150 }}>
          {RANGES.map((r) => <MenuItem key={r.days} value={r.days}>{r.label}</MenuItem>)}
        </TextField>
        <Text muted>{total}</Text>
      </Inline>
      <DataTable query={query} columns={columns} />
      {cursors.length > 0 || next ? (
        <Inline>
          <Button size="small" disabled={cursors.length === 0} onClick={() => { setCursors(cursors.slice(0, -1)); }}>Newer</Button>
          <Button size="small" disabled={!next} onClick={() => { if (next) setCursors([...cursors, next]); }}>{`Older ${String(PAGE)}`}</Button>
        </Inline>
      ) : null}
    </Section>
  );
}
