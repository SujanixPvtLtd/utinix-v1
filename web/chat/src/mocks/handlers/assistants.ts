import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import {
  assistantById,
  assistantDetail,
  assistantDocs,
  assistantHistory,
  assistantQA,
  assistantTests,
  assistants,
} from "data/assistants";

const api = (p: string): string => `${apiBase}${p}`;

export const assistantsHandlers = [
  http.get(api("/assistants"), ({ request }) => {
    const url = new URL(request.url);
    const dept = url.searchParams.get("dept");
    const list = dept
      ? assistants.filter((a) => a.dept === dept)
      : assistants;
    return HttpResponse.json({ assistants: list });
  }),
  http.get(api("/assistants/:id"), ({ params }) => {
    if (params.id === assistantDetail.id) return HttpResponse.json(assistantDetail);
    const a = assistantById(String(params.id));
    return a ? HttpResponse.json(a) : new HttpResponse(null, { status: 404 });
  }),
  http.patch(api("/assistants/:id"), async ({ params, request }) => {
    const a = assistantById(String(params.id));
    if (!a) return new HttpResponse(null, { status: 404 });
    const patch = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...a, ...patch });
  }),
  http.post(api("/assistants"), async ({ request }) => {
    const body = (await request.json()) as { name: string; dept: string };
    return HttpResponse.json({
      ...assistantDetail,
      id: `a-${Math.random().toString(36).slice(2, 7)}`,
      name: body.name,
      dept: body.dept,
      status: "private",
      ver: 1,
    });
  }),
  http.delete(api("/assistants/:id"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.get(api("/assistants/:id/tests"), () =>
    HttpResponse.json({ tests: assistantTests }),
  ),
  http.post(api("/assistants/:id/tests"), async ({ request }) =>
    HttpResponse.json(await request.json()),
  ),
  http.post(api("/assistants/:id/tests/run"), () =>
    HttpResponse.json({
      results: assistantTests.map((t) => ({ id: t.id, result: t.lastResult ?? "pass" })),
      passPct: Math.round(
        (assistantTests.filter((t) => t.lastResult === "pass").length /
          assistantTests.length) *
          100,
      ),
    }),
  ),
  http.get(api("/assistants/:id/qa"), () =>
    HttpResponse.json({ qa: assistantQA }),
  ),
  http.post(api("/assistants/:id/qa"), async ({ request }) =>
    HttpResponse.json({ ok: true, qa: await request.json() }),
  ),
  http.get(api("/assistants/:id/docs"), () =>
    HttpResponse.json({ docs: assistantDocs }),
  ),
  http.post(api("/assistants/:id/docs"), async () =>
    HttpResponse.json({ id: `doc-${Date.now().toString(36)}`, status: "processing" }),
  ),
  http.delete(api("/assistants/:aid/docs/:did"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.get(api("/assistants/:id/history"), () =>
    HttpResponse.json({ history: assistantHistory }),
  ),
  http.post(api("/assistants/:id/publish"), async ({ request }) => {
    const body = (await request.json()) as { scope: string };
    return HttpResponse.json({
      releaseGate: { passPct: 94, testsTotal: 32, testsPassed: 30, leaks: 0 },
      liveVersion: (assistantDetail.ver ?? 1) + 1,
      pendingAdminItems: body.scope === "org" ? [{ title: "Org approval", kind: "approval" }] : [],
    });
  }),
  http.post(api("/assistants/:id/duplicate"), ({ params }) => {
    const a = assistantById(String(params.id));
    if (!a) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ ...a, id: `${a.id}-copy`, name: `${a.name} (copy)`, status: "private" });
  }),
];
