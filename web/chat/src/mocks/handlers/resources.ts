import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { mockProjects } from "data/projects";
import { mockArtifacts } from "data/artifacts";
import { mockAssistants } from "data/assistants";
import { mockAgents } from "data/agents";
import { mockTasks, mockWorkflowForms } from "data/tasks";
import { mockKnowledge } from "data/knowledge";
import { mockConnectors } from "data/connectors";
import { mockScheduled } from "data/scheduled";
import { mockNotifications } from "data/notifications";

const first = <T,>(arr: T[]): T | undefined => arr[0];

export const resourceHandlers = [
  // Projects
  http.get(`${apiBase}/projects`, () => HttpResponse.json({ items: mockProjects })),
  http.get(`${apiBase}/projects/:id`, ({ params }) => {
    const p = mockProjects.find((x) => x.id === params.id) ?? first(mockProjects);
    return HttpResponse.json(p);
  }),
  http.post(`${apiBase}/projects`, () => HttpResponse.json({ id: `p_${Date.now().toString(36)}` }, { status: 201 })),

  // Artifacts
  http.get(`${apiBase}/artifacts`, () => HttpResponse.json({ items: mockArtifacts })),
  http.get(`${apiBase}/artifacts/:id`, ({ params }) =>
    HttpResponse.json(mockArtifacts.find((a) => a.id === params.id) ?? first(mockArtifacts)),
  ),
  http.post(`${apiBase}/artifacts/:id\\:publish`, () => HttpResponse.json({ ok: true })),
  http.post(`${apiBase}/artifacts/:id\\:share`, () => HttpResponse.json({ url: "https://utinix.ai/s/aBc123" })),

  // Assistants
  http.get(`${apiBase}/assistants`, () => HttpResponse.json({ items: mockAssistants })),
  http.get(`${apiBase}/assistants/:id`, ({ params }) =>
    HttpResponse.json(mockAssistants.find((a) => a.id === params.id) ?? first(mockAssistants)),
  ),
  http.post(`${apiBase}/assistants/:id\\:publish`, () => HttpResponse.json({ status: "preview" })),

  // Agents
  http.get(`${apiBase}/agents`, () => HttpResponse.json({ items: mockAgents })),
  http.get(`${apiBase}/agents/:id`, ({ params }) =>
    HttpResponse.json(mockAgents.find((a) => a.id === params.id) ?? first(mockAgents)),
  ),
  http.get(`${apiBase}/runs/:id`, ({ params }) =>
    HttpResponse.json({
      id: String(params.id),
      agent: "Dispatch disconnection notices",
      startedAt: "09:12",
      elapsed: "4m",
      status: "running",
      steps: [
        { id: 1, label: "Load account batch", status: "ok" },
        { id: 2, label: "Draft notices", status: "ok" },
        { id: 3, label: "Approve sending", status: "waiting" },
      ],
      limits: { messages: { used: 42, limit: 100 } },
    }),
  ),

  // Tasks
  http.get(`${apiBase}/tasks`, ({ request }) => {
    const url = new URL(request.url);
    const view = url.searchParams.get("view") ?? "started";
    return HttpResponse.json({ items: mockTasks.filter((t) => t.status === view) });
  }),
  http.get(`${apiBase}/tasks/:id`, ({ params }) =>
    HttpResponse.json({
      id: String(params.id),
      title: "Approve: suspend account C-0043-291",
      workflowName: "Account suspension",
      kind: "approval",
      from: "Billing agent",
      dueAt: "Due today",
      summary: "Account has 3 missed cycles with no field dispute.",
      facts: [
        ["Account", "C-0043-291"],
        ["Balance", "₹14,220"],
        ["Missed cycles", "3"],
      ],
      checks: [
        ["Policy check: §3.2 met", "ok"],
        ["Field dispute: none", "ok"],
      ],
      sampleText: "Dear consumer,\n\nYour account C-0043-291 has outstanding dues…",
      steps: [
        { id: 1, label: "Draft", status: "done" },
        { id: 2, label: "Approve", status: "active" },
        { id: 3, label: "Send", status: "pending" },
      ],
    }),
  ),
  http.post(`${apiBase}/tasks/:id\\:decide`, () => HttpResponse.json({ ok: true })),

  // Workflow forms
  http.get(`${apiBase}/workflows/forms`, () => HttpResponse.json({ items: mockWorkflowForms })),
  http.get(`${apiBase}/workflows/forms/:i`, ({ params }) =>
    HttpResponse.json(mockWorkflowForms.find((w) => String(w.i) === String(params.i)) ?? first(mockWorkflowForms)),
  ),
  http.post(`${apiBase}/workflows/forms/:i\\:start`, () => HttpResponse.json({ id: `t_${Date.now().toString(36)}` })),

  // Knowledge
  http.get(`${apiBase}/knowledge`, () => HttpResponse.json({ items: mockKnowledge })),
  http.get(`${apiBase}/knowledge/:id`, ({ params }) =>
    HttpResponse.json(mockKnowledge.find((k) => k.id === params.id) ?? first(mockKnowledge)),
  ),

  // Connectors
  http.get(`${apiBase}/connectors`, () => HttpResponse.json({ items: mockConnectors })),
  http.get(`${apiBase}/connectors/:id`, ({ params }) => {
    const c = mockConnectors.find((x) => x.id === params.id) ?? first(mockConnectors);
    return HttpResponse.json({
      ...c,
      tools: [
        { tool: "search", desc: "Search records matching a query.", policy: "always" },
        { tool: "readDoc", desc: "Read a document by ID.", policy: "ask" },
        { tool: "writeDoc", desc: "Create or edit a document.", policy: "blockedByAdmin" },
      ],
    });
  }),
  http.post(`${apiBase}/connectors`, () => HttpResponse.json({ id: `cx_${Date.now().toString(36)}` })),
  http.patch(`${apiBase}/connectors/:id/tools/:tool`, () => HttpResponse.json({ ok: true })),

  // Scheduled
  http.get(`${apiBase}/scheduled`, ({ request }) => {
    const url = new URL(request.url);
    const tab = url.searchParams.get("tab") ?? "active";
    return HttpResponse.json({
      items: mockScheduled.filter((s) => (tab === "active" ? s.on : !s.on)),
    });
  }),
  http.get(`${apiBase}/scheduled/:id`, ({ params }) => {
    const s = mockScheduled.find((x) => x.id === params.id) ?? first(mockScheduled);
    return HttpResponse.json({
      ...s,
      prompt: "Summarize outages on Ward 12 feeders in the last 24 hours. Share with Field Ops.",
      runs: [
        { status: "ok", when: "Yesterday 09:00", summary: "12 tickets. No major events." },
        { status: "ok", when: "2 days ago 09:00", summary: "7 tickets." },
      ],
    });
  }),
  http.post(`${apiBase}/scheduled`, () => HttpResponse.json({ id: `s_${Date.now().toString(36)}` })),
  http.post(`${apiBase}/scheduled/:id\\:toggle`, () => HttpResponse.json({ ok: true })),
  http.post(`${apiBase}/scheduled/:id\\:runNow`, () => HttpResponse.json({ ok: true })),

  // Notifications
  http.get(`${apiBase}/notifications`, () => HttpResponse.json({ items: mockNotifications })),

  // Actions
  http.post(`${apiBase}/actions/:id\\:decide`, () => HttpResponse.json({ ok: true })),
];
