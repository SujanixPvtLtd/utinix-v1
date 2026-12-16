import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { knowledgeById, knowledgeCollections } from "data/knowledge";

const api = (p: string): string => `${apiBase}${p}`;

export const knowledgeHandlers = [
  http.get(api("/knowledge"), () =>
    HttpResponse.json({
      collections: knowledgeCollections.map((k) => ({
        id: k.id,
        name: k.name,
        dept: k.dept,
        sensitivity: k.sensitivity,
        count: k.count,
        noAccess: k.noAccess ?? false,
        owner: k.owner,
      })),
    }),
  ),
  http.get(api("/knowledge/:id"), ({ params }) => {
    const k = knowledgeById(String(params.id));
    if (!k) return new HttpResponse(null, { status: 404 });
    if (k.noAccess) return new HttpResponse(null, { status: 403 });
    return HttpResponse.json(k);
  }),
  http.patch(api("/knowledge/:id"), async ({ params, request }) => {
    const k = knowledgeById(String(params.id));
    if (!k) return new HttpResponse(null, { status: 404 });
    const patch = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...k, ...patch });
  }),
  http.post(api("/knowledge"), async ({ request }) => {
    const body = (await request.json()) as { name: string; dept: string };
    return HttpResponse.json({
      id: `k-${Math.random().toString(36).slice(2, 5)}`,
      ...body,
      count: 0,
      docs: [],
      review: [],
      usedBy: [],
      sources: [],
    });
  }),
  http.delete(api("/knowledge/:id"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.get(api("/knowledge/:id/docs"), ({ params }) => {
    const k = knowledgeById(String(params.id));
    if (!k) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ docs: k.docs });
  }),
  http.post(api("/knowledge/:id/docs"), async () =>
    HttpResponse.json({ id: `doc-${Date.now().toString(36)}`, status: "processing" }),
  ),
  http.delete(api("/knowledge/:id/docs/:docId"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.get(api("/knowledge/:id/review"), ({ params }) => {
    const k = knowledgeById(String(params.id));
    if (!k) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ review: k.review });
  }),
  http.post(api("/knowledge/:id/review/:docId/approve"), () =>
    HttpResponse.json({ ok: true, status: "live" }),
  ),
  http.post(api("/knowledge/:id/review/:docId/reject"), async ({ request }) =>
    HttpResponse.json({ ok: true, status: "rejected", reason: await request.json() }),
  ),
  http.get(api("/knowledge/:id/search"), ({ request }) => {
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    return HttpResponse.json({
      hits: [
        { snippet: `"${q}" — a matching clause at p. 12`, docId: "k2-d1", page: 12, score: 0.91 },
        { snippet: `Related mention of "${q}" at p. 34`, docId: "k2-d1", page: 34, score: 0.78 },
      ],
    });
  }),
];
