import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { agentById, agentTemplates, agents, runById, runs } from "data/agents";

const api = (p: string): string => `${apiBase}${p}`;

export const agentsHandlers = [
  http.get(api("/agents"), () => HttpResponse.json({ agents })),
  http.get(api("/agents/templates"), () =>
    HttpResponse.json({ templates: agentTemplates }),
  ),
  http.get(api("/agents/:id"), ({ params }) => {
    const a = agentById(String(params.id));
    return a ? HttpResponse.json(a) : new HttpResponse(null, { status: 404 });
  }),
  http.patch(api("/agents/:id"), async ({ params, request }) => {
    const a = agentById(String(params.id));
    if (!a) return new HttpResponse(null, { status: 404 });
    const patch = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...a, ...patch });
  }),
  http.post(api("/agents"), async ({ request }) => {
    const body = (await request.json()) as { name: string; dept: string };
    return HttpResponse.json({
      id: `ag-${Math.random().toString(36).slice(2, 7)}`,
      ...body,
      level: 1,
      on: false,
      status: "draft",
    });
  }),
  http.delete(api("/agents/:id"), () => new HttpResponse(null, { status: 204 })),
  http.post(api("/agents/:id/pause"), () =>
    HttpResponse.json({ ok: true, status: "paused" }),
  ),
  http.post(api("/agents/:id/resume"), () =>
    HttpResponse.json({ ok: true, status: "active" }),
  ),
  http.post(api("/agents/:id/test-run"), ({ params }) => {
    const a = agentById(String(params.id));
    if (!a) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({
      id: `run-test-${Date.now().toString(36)}`,
      agentId: a.id,
      startedAt: new Date().toISOString(),
      status: "completed",
      steps: a.plan.map((p) => ({ ...p, state: "done" })),
      used: { steps: a.plan.length, minutes: 1, costINR: 1 },
      outputs: [],
      test: true,
    });
  }),
  http.post(api("/agents/:id/run-now"), ({ params }) => {
    const a = agentById(String(params.id));
    if (!a) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({
      id: `run-${Date.now().toString(36)}`,
      agentId: a.id,
      startedAt: new Date().toISOString(),
      status: "running",
      steps: a.plan.map((p, i) => ({ ...p, state: i === 0 ? "running" : "todo" })),
      used: { steps: 0, minutes: 0, costINR: 0 },
      outputs: [],
    });
  }),
  http.get(api("/runs"), () => HttpResponse.json({ runs })),
  http.get(api("/runs/:id"), ({ params }) => {
    const r = runById(String(params.id));
    return r ? HttpResponse.json(r) : new HttpResponse(null, { status: 404 });
  }),
  http.post(api("/runs/:id/approve-step"), async ({ request }) =>
    HttpResponse.json({ ok: true, overrides: await request.json() }),
  ),
  http.post(api("/runs/:id/cancel-step"), () =>
    HttpResponse.json({ ok: true, cancelled: true }),
  ),
  http.post(api("/runs/:id/stop"), () =>
    HttpResponse.json({ ok: true, status: "stopped" }),
  ),
];
