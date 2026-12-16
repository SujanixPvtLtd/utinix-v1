import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { sourceById, sources } from "data/sources";

const api = (p: string): string => `${apiBase}${p}`;

export const sourcesHandlers = [
  http.get(api("/sources/:id"), ({ params }) => {
    const s = sourceById(String(params.id));
    return s ? HttpResponse.json(s) : new HttpResponse(null, { status: 404 });
  }),
  http.post(api("/sources/resolve"), async ({ request }) => {
    const body = (await request.json()) as { ids: string[] };
    const resolved = body.ids.map((id) => sourceById(id)).filter((s) => s !== undefined);
    return HttpResponse.json({ sources: resolved });
  }),
  http.get(api("/sources"), ({ request }) => {
    const url = new URL(request.url);
    const chatId = url.searchParams.get("chatId");
    void chatId;
    return HttpResponse.json({ sources });
  }),
];
