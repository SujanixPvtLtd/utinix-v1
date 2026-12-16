import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { workflowForms, workflowTasks } from "data/tasks";
type WorkflowForm = (typeof workflowForms)[number];

const api = (p: string): string => `${apiBase}${p}`;

export const tasksHandlers = [
  http.get(api("/tasks"), ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const list = status
      ? workflowTasks.filter((t) => t.status === status)
      : workflowTasks;
    return HttpResponse.json({ tasks: list });
  }),
  http.get(api("/tasks/:id"), ({ params }) => {
    const t = workflowTasks.find((x) => x.id === params.id);
    return t ? HttpResponse.json(t) : new HttpResponse(null, { status: 404 });
  }),
  http.post(api("/tasks/:id/decision"), async ({ request }) =>
    HttpResponse.json({ ok: true, decision: await request.json(), at: new Date().toISOString() }),
  ),
  http.post(api("/tasks/:id/start"), () =>
    HttpResponse.json({ ok: true, status: "started" }),
  ),
  http.get(api("/workflows"), () =>
    HttpResponse.json({ forms: workflowForms }),
  ),
  http.get(api("/workflows/:id"), ({ params }) => {
    const form = workflowForms.find((f: WorkflowForm) => (f as { workflowId?: string }).workflowId === params.id);
    return form ? HttpResponse.json(form) : new HttpResponse(null, { status: 404 });
  }),
  http.post(api("/workflows/:id/start"), async ({ request }) =>
    HttpResponse.json({
      runId: `wfr-${Date.now().toString(36)}`,
      status: "started",
      body: await request.json(),
    }),
  ),
];
