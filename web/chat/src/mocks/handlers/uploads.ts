import { http, HttpResponse } from "msw";
import { apiBase } from "config";

const api = (p: string): string => `${apiBase}${p}`;

// Uploads go through a two-step signed-URL flow. The mock writes to a fake path
// and returns a FileRef the frontend can attach to a message or a project.
export const uploadsHandlers = [
  // Single-step multipart upload used by the chat composer (contracts/openapi/chat.yaml uploadFile).
  http.post(api("/uploads"), async ({ request }) => {
    const form = await request.formData();
    const file = form.get("file");
    const name = file instanceof File ? file.name : "upload";
    const size = file instanceof File ? file.size : 0;
    const fileId = `f-${Math.random().toString(36).slice(2, 10)}`;
    await new Promise((r) => setTimeout(r, 400));
    return HttpResponse.json({ fileId, name, size, kind: name.split(".").pop()?.toUpperCase() ?? "FILE" }, { status: 201 });
  }),
  http.post(api("/uploads/sign"), async ({ request }) => {
    const body = (await request.json()) as { name: string; size: number; kind: string };
    const fileId = `f-${Math.random().toString(36).slice(2, 10)}`;
    return HttpResponse.json({
      fileId,
      uploadUrl: `/mock-uploads/${fileId}`,
      headers: { "x-mock-signed": "1" },
      expiresInSec: 600,
      body,
    });
  }),
  http.put(api("/mock-uploads/:fileId"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.post(api("/uploads/finish"), async ({ request }) => {
    const body = (await request.json()) as { fileId: string; name: string; size: number; kind: string };
    return HttpResponse.json({
      fileId: body.fileId,
      name: body.name,
      size: body.size,
      kind: body.kind,
      url: `/files/${body.fileId}/${body.name}`,
      pii: { held: false },
    });
  }),
  http.get(api("/uploads/:fileId"), ({ params }) =>
    HttpResponse.json({
      fileId: String(params.fileId),
      name: "mocked.pdf",
      size: 1024,
      kind: "application/pdf",
      url: `/files/${String(params.fileId)}/mocked.pdf`,
      pii: { held: false },
    }),
  ),
];
