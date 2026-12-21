// Maps the server's stable `errorCode` for a chat attachment (ADR 0023) to UI copy.
//
// The server never sends prose for an attachment refusal — only a short code — so this
// is the only place the strings live. New codes land here first; a key we do not know
// falls through to a generic refusal rather than an empty string.

export const attachmentErrorCopy: Record<string, string> = {
  malware_eicar: "This file matches a test malware signature.",
  malware_signature: "The file was flagged by the malware scanner.",
  macro_enabled: "Macros are not allowed. Re-save the document without macros.",
  pdf_javascript: "This PDF contains JavaScript. Re-export it without scripts.",
  pdf_embedded_file:
    "This PDF embeds another file. Flatten it before uploading.",
  pdf_encrypted: "This PDF is encrypted. Remove the password and try again.",
  docx_bad_zip: "The file is not a valid DOCX.",
  upload_too_large: "The file is larger than 20 MB.",
  unsupported_mime: "This file type is not accepted here.",
  chat_quota_exceeded:
    "This chat has no more room for uploads. Delete one and try again.",
  object_blocked: "The scanner refused this file.",
  object_missing: "The file is no longer available.",
  empty_document: "The document had no text to read.",
  encrypted: "The document is encrypted.",
  corrupt: "The document is corrupt.",
  unsupported_type: "This file type is not accepted here.",
  embed_unavailable:
    "The server could not process the file right now. Try again.",
  extraction_failed:
    "The server could not read this file. Try a different file.",
};

export const attachmentErrorText = (code: string | undefined): string => {
  if (!code) return "The file was refused.";
  return attachmentErrorCopy[code] ?? "The file was refused.";
};
