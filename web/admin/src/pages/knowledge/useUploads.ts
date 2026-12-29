// The files being added on Knowledge › Add documents: each is stored, then queued for reading.
import { useRef, useState } from "react";
import { ApiError } from "../../api/client";
import { createIngestion } from "../../api/live/ingestions";
import { MAX_UPLOAD_BYTES, uploadKnowledgeFile } from "../../api/live/uploads";
import { refusalText } from "./IngestionLabels";

export interface Target {
  collectionId: string;
  /** ISO dates, or null for the document's own. */
  from: string | null;
  to: string | null;
}

function whyRefused(e: unknown): string {
  const known = e instanceof ApiError ? refusalText(e.code) : undefined;
  return known ?? (e instanceof Error ? e.message : "The file could not be added");
}

export type Progress =
  | { step: "waiting" }
  | { step: "sending"; percent: number }
  | { step: "queued"; jobId: string }
  | { step: "refused"; why: string };

export interface Upload {
  /** Also the idempotency key, so a retry never queues the file twice. */
  id: string;
  file: File;
  target: Target;
  progress: Progress;
}

/** One file at a time: the server holds each whole file in memory and takes only two at once. */
export function useUploads() {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const waiting = useRef<Upload[]>([]);
  const busy = useRef(false);

  const report = (id: string, progress: Progress) => {
    setUploads((all) => all.map((u) => (u.id === id ? { ...u, progress } : u)));
  };

  const send = async ({ id, file, target }: Upload) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      report(id, { step: "refused", why: "The file is over 200 MB" });
      return;
    }
    report(id, { step: "sending", percent: 0 });
    try {
      const stored = await uploadKnowledgeFile(file, (percent) => { report(id, { step: "sending", percent }); });
      const job = await createIngestion({
        collection_id: target.collectionId,
        object_ref: stored.object_ref,
        filename: file.name,
        effective_from: target.from,
        effective_to: target.to,
      }, id);
      report(id, { step: "queued", jobId: job.job_id });
    } catch (e) {
      report(id, { step: "refused", why: whyRefused(e) });
    }
  };

  const drain = async () => {
    if (busy.current) return;
    busy.current = true;
    for (let next = waiting.current.shift(); next; next = waiting.current.shift()) await send(next);
    busy.current = false;
  };

  const add = (files: File[], target: Target) => {
    const added = files.map((file): Upload => ({ id: crypto.randomUUID(), file, target, progress: { step: "waiting" } }));
    setUploads((all) => [...all, ...added]);
    waiting.current.push(...added);
    void drain();
  };

  const retry = (upload: Upload) => {
    report(upload.id, { step: "waiting" });
    waiting.current.push(upload);
    void drain();
  };

  return { uploads, add, retry };
}
