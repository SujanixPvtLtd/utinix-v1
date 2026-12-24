// Monitoring & audit › Traces (/monitoring/traces). Live: findTrace (contracts/openapi/admin.yaml).
// One answer's steps from the audit trail, Conduit's request log and Shield's decisions: steps,
// timings and outcomes only. The question and answer are not shown (I-1): a trace must not let
// anyone read a colleague's chat. Auditors and security admins only.
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { useSearchParams } from "react-router";
import { findTrace, isRequestId, type TraceStatus } from "../../api/live/monitoring";
import { Callout, Inline, LoadError, Loading, PageHeader, Panel, Section, StatusChip, Text, TraceWaterfall } from "../../components";
import type { Tone } from "../../theme";

const STATUS: Record<TraceStatus, { label: string; tone: Tone }> = {
  answered: { label: "Answered", tone: "ok" },
  refused: { label: "Refused", tone: "warn" },
  in_progress: { label: "In progress", tone: "sec" },
  unfinished: { label: "Unfinished", tone: "err" },
};

const seconds = (ms: number) => (ms < 1000 ? `${String(ms)} ms` : `${(ms / 1000).toFixed(2)} s`);

export default function MonitoringTracesPage() {
  // ?request=<id> lets the audit log or a support note link straight to a trace.
  const [params, setParams] = useSearchParams();
  const [value, setValue] = useState(params.get("request") ?? "");
  const [invalid, setInvalid] = useState(false);
  const trace = useMutation({ mutationFn: findTrace });

  const submit = (e?: SyntheticEvent) => {
    e?.preventDefault();
    const id = value.trim();
    if (!isRequestId(id)) { setInvalid(true); return; }
    setInvalid(false);
    setParams({ request: id }, { replace: true });
    trace.mutate(id);
  };

  // Opened from a link: look the request up once, without a click.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const id = params.get("request")?.trim() ?? "";
    if (isRequestId(id)) trace.mutate(id);
  }, [params, trace]);

  const t = trace.data;
  return (
    <Section>
      <PageHeader title="Traces" subtitle="Exactly why an answer came out the way it did – every step, source and check." />
      <form onSubmit={submit} noValidate>
        <Inline>
          <TextField
            size="small"
            value={value}
            placeholder="Paste a request ID from the audit log"
            onChange={(e) => { setValue(e.target.value); setInvalid(false); }}
            error={invalid}
            helperText={invalid ? "A request ID looks like 294e5ee2-7bd2-40b5-b277-bad45e005e2b." : undefined}
            slotProps={{ htmlInput: { "aria-label": "Request ID", spellCheck: false } }}
            sx={{ flex: "1 1 380px" }}
          />
          <Button type="submit" variant="contained" loading={trace.isPending}>Find</Button>
        </Inline>
      </form>
      {trace.isPending ? <Loading /> : null}
      {trace.isError ? <LoadError error={trace.error} /> : null}
      {t ? (
        <Panel
          title={`Request ${t.requestId.slice(0, 8)}`}
          aside={
            <>
              <StatusChip label={STATUS[t.status].label} tone={STATUS[t.status].tone} />
              <Text muted>{[t.time, t.durationMs === undefined ? null : seconds(t.durationMs), t.actor].filter(Boolean).join(" · ")}</Text>
            </>
          }
        >
          <TraceWaterfall spans={t.spans} />
          {t.notes.map((n) => <Callout key={n}>{n}</Callout>)}
        </Panel>
      ) : null}
    </Section>
  );
}
