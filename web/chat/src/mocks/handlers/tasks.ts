import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import {
  applyDecision,
  mockStarted,
  mockTasks,
  mockWorkflowForms,
  startWorkflow,
  taskById,
} from "data/tasks";

const api = (p: string): string => `${apiBase}${p}`;

interface DecideBody {
  decision?: string;
  comment?: string;
  choice?: string;
}

export const tasksHandlers = [
  http.get(api("/tasks"), ({ request }) => {
    const inbox = new URL(request.url).searchParams.get("inbox") ?? "todo";
    if (inbox === "started") return HttpResponse.json({ items: mockStarted });
    const status = inbox === "done" ? "done" : "todo";
    return HttpResponse.json({ items: mockTasks.filter((t) => t.status === status) });
  }),
  http.get(api("/tasks/:id"), ({ params }) => {
    const t = taskById(String(params.id));
    return t === undefined ? new HttpResponse(null, { status: 404 }) : HttpResponse.json(t);
  }),
  http.post(api("/tasks/:id\\:decide"), async ({ params, request }) => {
    const body = (await request.json()) as DecideBody;
    const out = applyDecision(
      String(params.id),
      body.decision ?? "",
      body.comment ?? "",
      body.choice,
    );
    if (!out.ok) {
      return HttpResponse.json(
        { code: out.error ?? "invalid", title: out.message },
        { status: out.error === "not_found" ? 404 : 422 },
      );
    }
    return HttpResponse.json({ ok: true, message: out.message });
  }),
  http.get(api("/workflows/forms"), () => HttpResponse.json({ items: mockWorkflowForms })),
  http.get(api("/workflows/forms/:i"), ({ params }) => {
    const f = mockWorkflowForms.find((x) => String(x.i) === String(params.i));
    return f === undefined ? new HttpResponse(null, { status: 404 }) : HttpResponse.json(f);
  }),
  http.post(api("/workflows/forms/:i\\:start"), ({ params }) => {
    const row = startWorkflow(Number(params.i));
    return row === undefined
      ? new HttpResponse(null, { status: 404 })
      : HttpResponse.json({ id: row.id, status: "started" });
  }),
];
