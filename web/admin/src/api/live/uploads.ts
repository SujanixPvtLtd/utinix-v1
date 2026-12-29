// POST /admin/v1/uploads: one knowledge document into the object store (Lens). XMLHttpRequest,
// because fetch cannot say how much of a body has been sent.
import { ApiError, csrfToken, type Problem } from "../client";

export interface KnowledgeUpload {
  /** What `createIngestion` takes. The same bytes give the same one. */
  object_ref: string;
  /** The file name as it was stored, masked (I-6). */
  name: string;
  media_type: string;
  size_bytes: number;
}

/** The object store's own cap for one file. */
export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

/** The types the Knowledge lane reads. The server decides from the bytes; this only guides the picker. */
export const UPLOAD_TYPES = [
  ".pdf", ".docx", ".pptx", ".xlsx", ".csv", ".tsv", ".txt", ".text", ".md", ".markdown", ".html", ".htm", ".json", ".xml", ".jpg", ".jpeg", ".png",
];

/** `onProgress` gets 0 to 100. Rejects with `ApiError`, whose message says why a file was refused. */
export function uploadKnowledgeFile(file: File, onProgress: (percent: number) => void): Promise<KnowledgeUpload> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/admin/v1/uploads");
    xhr.responseType = "json";
    xhr.setRequestHeader("Accept", "application/json");
    const csrf = csrfToken();
    if (csrf) xhr.setRequestHeader("X-CSRF-Token", csrf);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && e.total > 0) onProgress(Math.floor((100 * e.loaded) / e.total)); };
    xhr.onload = () => {
      if (xhr.status === 201) resolve(xhr.response as KnowledgeUpload);
      else reject(new ApiError(xhr.status, (xhr.response ?? {}) as Partial<Problem>));
    };
    xhr.onerror = () => { reject(new ApiError(0, { title: "The connection was lost. Try again.", code: "network" })); };
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}
