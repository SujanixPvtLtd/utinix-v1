import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { scheduledTasks } from "data/scheduled";

const api = (p: string): string => `${apiBase}${p}`;

export const scheduledHandlers = [
  http.get(api("/scheduled"), () =>
    HttpResponse.json({ tasks: scheduledTasks }),
  ),
  http.get(api("/scheduled/:id"), ({ params }) => {
    const t = scheduledTasks.find((x) => x.id === params.id);
    return t ? HttpResponse.json(t) : new HttpResponse(null, { status: 404 });
  }),
  http.post(api("/scheduled"), async ({ request }) => {
    const body = (await request.json()) as { name: string; sched: string; prompt: string };
    return HttpResponse.json({
      id: `t-${Math.random().toString(36).slice(2, 7)}`,
      ...body,
      on: true,
      nextAt: new Date(Date.now() + 86_400_000).toISOString(),
      lastStatus: "ok",
      lastAt: new Date().toISOString(),
      notify: [],
      runs: [],
    });
  }),
  http.patch(api("/scheduled/:id"), async ({ params, request }) => {
    const t = scheduledTasks.find((x) => x.id === params.id);
    if (!t) return new HttpResponse(null, { status: 404 });
    const patch = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...t, ...patch });
  }),
  http.delete(api("/scheduled/:id"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.post(api("/scheduled/:id/pause"), () =>
    HttpResponse.json({ ok: true, on: false }),
  ),
  http.post(api("/scheduled/:id/resume"), () =>
    HttpResponse.json({ ok: true, on: true }),
  ),
  http.post(api("/scheduled/:id/run-now"), ({ params }) => {
    const t = scheduledTasks.find((x) => x.id === params.id);
    if (!t) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ status: "ok", when: new Date().toISOString(), summary: "Ran on demand" });
  }),
  http.get(api("/scheduled/:id/runs"), ({ params }) => {
    const t = scheduledTasks.find((x) => x.id === params.id);
    if (!t) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ runs: t.runs });
  }),
];
