// Knowledge › Add documents (/knowledge/ingestions). Live: POST /admin/v1/uploads stores a file,
// POST /admin/v1/ingestions queues it, GET /admin/v1/ingestions/{job_id} follows it. Needs
// knowledge_owner or platform_admin; identity comes from the session cookie only (I-2).
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { useQuery } from "@tanstack/react-query";
import { useState, type SyntheticEvent } from "react";
import { Link as RouterLink, useSearchParams } from "react-router";
import { getIngestion, isSettled } from "../../api/live/ingestions";
import { listReadQuality } from "../../api/live/readQuality";
import { UPLOAD_TYPES } from "../../api/live/uploads";
import { Callout, Icon, KeyValues, LoadError, Loadable, Loading, PageHeader, Panel, Section, Split, StatusChip, Text } from "../../components";
import { failureText, isScanning, jobLabel, stateLabel } from "./IngestionLabels";
import { useUploads, type Upload } from "./useUploads";

const useJob = (jobId: string) => useQuery({
  queryKey: ["ingestions.job", jobId],
  queryFn: () => getIngestion(jobId),
  // `failed` is tried again by the worker, so it is not the end either.
  refetchInterval: (q) => (q.state.data && isSettled(q.state.data.state) && q.state.data.state !== "failed" ? false : 2000),
});

function JobStatus({ jobId }: { jobId: string }) {
  const job = useJob(jobId);
  if (job.isPending) return <Loading />;
  if (job.isError) return <LoadError error={job.error} />;
  const j = job.data;
  return (
    <Box aria-live="polite">
      <KeyValues items={[{ label: "Job", value: j.job_id }, { label: "Collection", value: j.collection_id }, { label: "Passages stored", value: String(j.chunk_count) }]} />
      <Box sx={{ mt: 1.5 }}><StatusChip label={stateLabel[j.state].label} tone={stateLabel[j.state].tone} /></Box>
      {j.failures.map((f, i) => <Text key={i} muted>{`${failureText(f)}${f.detail_code ? ` (${f.detail_code})` : ""}`}</Text>)}
    </Box>
  );
}

/** What became of a queued file: read, refused or still under way. */
function Outcome({ jobId }: { jobId: string }) {
  const job = useJob(jobId);
  if (job.isError) return <StatusChip label="Status not available" tone="warn" />;
  const { label, tone } = job.data ? jobLabel(job.data) : stateLabel.pending;
  const why = job.data && !isScanning(job.data) ? job.data.failures.map(failureText).join(", ") : "";
  return (
    <Box sx={{ display: "grid", justifyItems: "end", gap: 0.5 }}>
      <StatusChip label={label} tone={tone} />
      {why ? <Text muted>{why}</Text> : null}
    </Box>
  );
}

function UploadRow({ upload: u, onRetry }: { upload: Upload; onRetry: () => void }) {
  const p = u.progress;
  return (
    <Box component="li" sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(140px, auto)", alignItems: "center", gap: 2, py: 1.25, borderTop: 1, borderColor: "divider" }}>
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ overflowWrap: "anywhere", fontWeight: 600 }}>{u.file.name}</Box>
        {p.step === "refused" ? <Text muted>{p.why}</Text> : null}
      </Box>
      {p.step === "waiting" ? <Box sx={{ justifySelf: "end" }}><StatusChip label="Waiting to upload" tone="mut" /></Box> : null}
      {p.step === "sending" ? (
        <Box>
          <LinearProgress variant="determinate" value={p.percent} aria-label={`Uploading ${u.file.name}`} sx={{ height: 6, borderRadius: 3 }} />
          <Text muted>{p.percent < 100 ? `Uploading ${String(p.percent)}%` : "Checking the file"}</Text>
        </Box>
      ) : null}
      {p.step === "queued" ? <Outcome jobId={p.jobId} /> : null}
      {p.step === "refused" ? <Box sx={{ justifySelf: "end" }}><Button size="small" color="inherit" onClick={onRetry} aria-label={`Try again: ${u.file.name}`}>Try again</Button></Box> : null}
    </Box>
  );
}

function DropZone({ disabled, onFiles }: { disabled: boolean; onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);
  return (
    <Box
      component="label"
      onDragOver={(e) => { e.preventDefault(); setOver(!disabled); }}
      onDragLeave={() => { setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!disabled) onFiles([...e.dataTransfer.files]); }}
      sx={{
        display: "flex", alignItems: "center", gap: 1.75, p: 2.5, border: "1.5px dashed", borderColor: over ? "primary.main" : "divider", borderRadius: 3.5,
        bgcolor: over ? "action.hover" : "background.paper", cursor: disabled ? "not-allowed" : "pointer", "&:focus-within": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
      }}
    >
      {/* Off-screen, not hidden: the picker must open from the keyboard. */}
      <input
        type="file"
        multiple
        disabled={disabled}
        accept={UPLOAD_TYPES.join(",")}
        style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
        onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = ""; }}
      />
      <Icon name="upload" />
      <Box>
        <Box component="span" sx={{ display: "block", fontWeight: 600 }}>Choose files or drop them here</Box>
        <Text muted>PDF, Word, Excel, PowerPoint, text, web pages, and photos or scans, up to 200 MB each</Text>
      </Box>
    </Box>
  );
}

function AddFiles({ collections }: { collections: { collection_id: string; name: string }[] }) {
  const [chosen, setChosen] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { uploads, add, retry } = useUploads();
  const collectionId = chosen || (collections[0]?.collection_id ?? "");
  const backwards = from !== "" && to !== "" && to <= from;
  if (collections.length === 0) return <Callout>There is no collection to add to yet.</Callout>;
  return (
    <>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "2fr 1fr 1fr" } }}>
        <TextField select size="small" label="Collection" value={collectionId} onChange={(e) => { setChosen(e.target.value); }}>
          {collections.map((c) => <MenuItem key={c.collection_id} value={c.collection_id}>{c.name}</MenuItem>)}
        </TextField>
        <TextField size="small" type="date" label="In force from" value={from} onChange={(e) => { setFrom(e.target.value); }} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField size="small" type="date" label="In force until" value={to} error={backwards} helperText={backwards ? "Must be after the first date" : undefined} onChange={(e) => { setTo(e.target.value); }} slotProps={{ inputLabel: { shrink: true } }} />
      </Box>
      <Text muted>Dates are optional and apply to the files you add next. A file with the same name as one already in the collection becomes its new version.</Text>
      <DropZone disabled={backwards} onFiles={(files) => { add(files, { collectionId, from: from || null, to: to || null }); }} />
      {uploads.length > 0 ? (
        <>
          <Box component="ul" aria-label="Files added" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {uploads.map((u) => <UploadRow key={u.id} upload={u} onRetry={() => { retry(u); }} />)}
          </Box>
          <Text muted>Reading continues if you leave this page once a file is uploaded. See <Link component={RouterLink} to={`/knowledge/quality?collection=${encodeURIComponent(collectionId)}`} color="inherit" underline="always">Read quality</Link> for how well each file was read.</Text>
        </>
      ) : null}
    </>
  );
}

export default function KnowledgeIngestionsPage() {
  const [params, setParams] = useSearchParams();
  const jobId = params.get("job") ?? "";
  const [lookup, setLookup] = useState(jobId);
  const collections = useQuery({ queryKey: ["readQuality", "collections"], queryFn: listReadQuality });
  const check = (e: SyntheticEvent) => { e.preventDefault(); if (lookup.trim()) setParams({ job: lookup.trim() }); };

  return (
    <Section>
      <PageHeader
        title="Add documents"
        subtitle="Add files to a collection. Each is scanned for viruses, read and made searchable. Who can find it comes from the collection; you never set it here."
      />
      <Split>
        <Panel title="Files">
          <Loadable query={collections}>{({ items }) => <AddFiles collections={items} />}</Loadable>
        </Panel>
        <Panel title="Follow a job">
          <Box component="form" onSubmit={check} sx={{ display: "flex", gap: 1, mb: 1 }}>
            <TextField size="small" label="Job id" value={lookup} onChange={(e) => { setLookup(e.target.value); }} sx={{ flex: 1 }} />
            {/* inherit: the brand red outline fails 4.5:1 in dark mode (axe) */}
            <Button type="submit" variant="outlined" color="inherit">Check</Button>
          </Box>
          {jobId ? <JobStatus jobId={jobId} /> : <Text muted>Enter a job id, from the quarantine list for example, to follow it.</Text>}
        </Panel>
      </Split>
    </Section>
  );
}
