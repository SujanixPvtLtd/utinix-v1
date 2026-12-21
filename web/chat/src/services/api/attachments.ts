// Per-chat attachments (ADR 0023). Uploads a PDF / DOCX / TXT / JSON into one chat and
// reads the chat's attachment list back. The server masks the filename at ingress and runs
// Shield's upload scan; the response carries a stable status (`pending`, `ingesting`,
// `ready`, `failed`, `quarantined`) and, on failure, an `errorCode` the UI maps to copy.

import axios from "../axios/axiosInstance";

export type AttachmentKind = "pdf" | "docx" | "txt" | "json";

export type AttachmentStatus =
  | "pending"
  | "ingesting"
  | "ready"
  | "failed"
  | "quarantined";

export interface Attachment {
  id: string;
  chatId: string;
  filename: string;
  kind: AttachmentKind;
  mime: string;
  sizeBytes: number;
  sha256: string;
  status: AttachmentStatus;
  chunkCount?: number;
  errorCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttachmentList {
  items: Attachment[];
}

export const uploadChatAttachment = async (
  chatId: string,
  file: File,
): Promise<Attachment> => {
  const form = new FormData();
  form.append("file", file);
  const res = await axios.post<Attachment>(
    `/api/v1/chats/${chatId}/attachments`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return res.data;
};

export const listChatAttachments = async (
  chatId: string,
): Promise<Attachment[]> => {
  const res = await axios.get<AttachmentList>(
    `/api/v1/chats/${chatId}/attachments`,
  );
  return res.data.items;
};
