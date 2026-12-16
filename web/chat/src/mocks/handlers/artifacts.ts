import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { artifactSummaries, artifactsDetail } from "data/artifacts";
import { userById } from "data/users";
import { daysAgo, hoursAgo } from "lib/time";

const api = (p: string): string => `${apiBase}${p}`;

export const artifactsHandlers = [
  http.get(api("/artifacts"), ({ request }) => {
    const url = new URL(request.url);
    const type = url.searchParams.get("type");
    const list = type
      ? artifactSummaries.filter((a) => a.type === type)
      : artifactSummaries;
    return HttpResponse.json({ artifacts: list });
  }),
  http.get(api("/artifacts/:id"), ({ params }) => {
    const summary = artifactSummaries.find((a) => a.id === params.id);
    const detail = artifactsDetail[String(params.id)];
    if (!summary) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(
      detail ?? {
        ...summary,
        chatId: "c1",
        projectId: null,
        versions: 1,
        html: `<article><h1>${summary.title}</h1><p>Placeholder body.</p></article>`,
        code: `# ${summary.title}\n\nPlaceholder body.`,
      },
    );
  }),
  http.patch(api("/artifacts/:id"), async ({ request }) =>
    HttpResponse.json(await request.json()),
  ),
  http.delete(api("/artifacts/:id"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.get(api("/artifacts/:id/versions"), () =>
    HttpResponse.json({
      versions: [
        { version: 3, at: hoursAgo(2), by: userById("u1"), note: "Fixed Division B count; added recommended actions" },
        { version: 2, at: daysAgo(1), by: userById("u1"), note: "Reordered sections for the DGM" },
        { version: 1, at: daysAgo(2), by: userById("u1"), note: "First draft" },
      ],
    }),
  ),
  http.post(api("/artifacts/:id/versions/:n/restore"), () =>
    HttpResponse.json({ ok: true, restored: true }),
  ),
  http.get(api("/artifacts/:id/comments"), () =>
    HttpResponse.json({
      comments: [
        { id: "cm1", by: userById("u3"), at: hoursAgo(3), body: "Please split Division B into sub-divisions when possible." },
        { id: "cm2", by: userById("u1"), at: hoursAgo(2), body: "Noted — will add a drill-down in the next version." },
      ],
    }),
  ),
  http.post(api("/artifacts/:id/comments"), async ({ request }) =>
    HttpResponse.json({ ok: true, comment: await request.json() }),
  ),
  http.post(api("/artifacts/:id/publish"), async ({ request }) =>
    HttpResponse.json({ ok: true, scope: await request.json() }),
  ),
  http.post(api("/artifacts/:id/share"), async ({ request }) =>
    HttpResponse.json({ url: `/share/${String(Math.random().toString(36).slice(2, 10))}`, shareId: `sh-${Date.now().toString(36)}`, body: await request.json() }),
  ),
  http.delete(api("/artifacts/:id/share/:shareId"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.post(api("/artifacts/:id/export"), async ({ request }) => {
    const body = (await request.json()) as { format: "pdf" | "md" | "html" };
    return HttpResponse.json({ url: `/exports/artifact.${body.format}` });
  }),
  http.post(api("/artifacts/:id/duplicate"), ({ params }) => {
    const src = artifactSummaries.find((a) => a.id === params.id);
    if (!src) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ ...src, id: `${src.id}-copy`, title: `${src.title} (copy)` });
  }),
];
