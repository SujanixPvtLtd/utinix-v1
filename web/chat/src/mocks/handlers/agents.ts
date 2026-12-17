import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import {
  agentById,
  agentTemplates,
  mockAgents,
  mockRuns,
  newAgentRecord,
  newRun,
  runById,
  toAgentCard,
  type AgentRecord,
  type RunRecord,
} from "data/agents";
import type { AgentDetail, AgentLimits, RunDetail, RunSummary, RunWaitingStep } from "services/api/agents";
import type { AgentLevel } from "components/sections/agents/AgentLevelChip";

const api = (p: string): string => `${apiBase}${p}`;
const notFound = (): Response => new HttpResponse(null, { status: 404 });
const TICK_MS = 1000;

const APPROVERS = [
  { id: "u7", name: "Ananya Ghosh, Revenue" },
  { id: "u9", name: "Arjun Kumar, Commercial" },
];

const OUTPUTS: Record<string, Array<{ filename: string; type: string; detail: string }>> = {
  ag1: [{ filename: "Arrears reminders - summary for DGM.docx", type: "DOC", detail: "1,962 sent, 58 failed numbers" }],
  ag2: [{ filename: "Exception triage - today.xlsx", type: "XLS", detail: "1,368 cases assigned" }],
  ag3: [{ filename: "Site visits - Dec.xlsx", type: "XLS", detail: "600 accounts ranked" }],
  ag4: [
    { filename: "Monthly MIS - Dec 2026.xlsx", type: "XLS", detail: "5 sheets" },
    { filename: "DGM summary - Dec 2026.docx", type: "DOC", detail: "1 page" },
  ],
};

const isBig = (title: string): boolean => /SMS|work orders/i.test(title);

/** Move a live run forward by the number of ticks that have elapsed since it was last read. */
const advance = (r: RunRecord): void => {
  if (!r.auto || r.status !== "running") return;
  const agent = agentById(r.agentId);
  const level = agent?.level ?? 1;
  let guard = 0;
  const isRunning = (): boolean => r.status === "running";
  while (isRunning() && Date.now() - r.tickAt >= TICK_MS && guard < 20) {
    guard += 1;
    r.tickAt += TICK_MS;
    const i = r.steps.findIndex((s) => s.state === "running" || s.state === "todo");
    if (i < 0) {
      r.status = "completed";
      r.outputs =
        OUTPUTS[r.agentId] ?? [
          {
            filename: `${agent?.name ?? "Agent"}${r.test ? " - test report" : " - result"}.docx`,
            type: "DOC",
            detail: r.test ? "Every step, on sample data" : "Summary of the run",
          },
        ];
      break;
    }
    const s = r.steps[i];
    if (s === undefined) break;
    if (s.state === "todo") {
      if (s.kind === "write" && r.test) {
        s.state = "done";
        s.out = "Dry run, nothing changed";
        continue;
      }
      const auto = level === 4 || (level === 3 && r.planOk && !isBig(s.title));
      if (s.kind === "write" && !auto) {
        s.state = "waiting";
        r.status = "waitingForYou";
        break;
      }
      s.state = "running";
    } else {
      s.state = "done";
      const p = agent?.plan[i];
      if (p !== undefined && s.out === "") s.out = p.out;
      r.used = [r.used[0] + 2, r.used[1] + 1, r.used[2] + 6];
    }
  }
  if (r.status === "running" && Date.now() - r.tickAt > TICK_MS * 30) r.tickAt = Date.now();
};

const summaryOf = (r: RunRecord): RunSummary => {
  advance(r);
  return {
    id: r.id,
    agentId: r.agentId,
    agentName: agentById(r.agentId)?.name ?? r.agentId,
    status: r.status,
    startedAt: r.startedAt,
    by: r.by,
    test: r.test,
    done: r.steps.filter((s) => s.state === "done").length,
    total: r.steps.length,
    costINR: r.used[2],
  };
};

const waitingOf = (r: RunRecord): RunWaitingStep | undefined => {
  const index = r.steps.findIndex((s) => s.state === "waiting");
  const step = r.steps[index];
  if (step === undefined) return undefined;
  const sms = r.agentId === "ag1" && /SMS/.test(step.title);
  return {
    index,
    title: step.title,
    fields: sms
      ? [
          { label: "Recipients", value: "1,962 consumers, 3 templates, amounts checked against the bill" },
          {
            label: "Message (English)",
            value:
              "Dear consumer, Rs {amount} is due on account {account}. Please pay by 20 Dec to avoid disconnection proceedings.",
          },
        ]
      : [
          { label: "Action", value: step.title },
          { label: "System", value: step.tool ?? "Connected system" },
        ],
    requireSecondApprover: sms,
    approvers: APPROVERS,
  };
};

const detailOfRun = (r: RunRecord): RunDetail => {
  advance(r);
  const a = agentById(r.agentId);
  const lim = a?.limits ?? { maxSteps: 30, maxMinutes: 15, maxCostINR: 100, maxRecords: 0 };
  const waiting = waitingOf(r);
  return {
    id: r.id,
    agentId: r.agentId,
    agentName: a?.name ?? r.agentId,
    level: a?.level ?? 1,
    status: r.status,
    startedAt: r.startedAt,
    by: r.by,
    test: r.test,
    ...(r.note !== undefined && { note: r.note }),
    plan: r.steps,
    ...(waiting !== undefined && { waitingStep: waiting }),
    limits: {
      steps: [r.used[0], lim.maxSteps],
      minutes: [r.used[1], lim.maxMinutes],
      costINR: [r.used[2], lim.maxCostINR],
      records: [0, lim.maxRecords],
    },
    outputs: r.outputs,
    checks: [
      { label: "Permissions", detail: "Every read used your access", ok: true },
      { label: "Hidden instructions", detail: "Tool results scanned, none found", ok: true },
      { label: "Personal data", detail: "Masked before the model", ok: true },
      { label: "Audit", detail: "Every step recorded", ok: true },
    ],
  };
};

const detailOfAgent = (a: AgentRecord): AgentDetail => {
  const last = mockRuns.find((r) => r.agentId === a.id);
  return {
    ...toAgentCard(a),
    desc: a.desc,
    plan: a.plan,
    tools: a.tools,
    limits: a.limits,
    ownerName: "Priya Sen",
    ...(a.pendingLevel !== undefined && { pendingLevel: a.pendingLevel }),
    ...(last !== undefined && { lastRunId: last.id }),
  };
};

export const agentsHandlers = [
  // GET /agents (list root) is served by resources.ts as { items }.
  http.get(api("/agents/templates"), () => HttpResponse.json({ items: agentTemplates })),
  http.get(api("/agents/:id"), ({ params }) => {
    const a = agentById(String(params.id));
    return a ? HttpResponse.json(detailOfAgent(a)) : notFound();
  }),
  http.patch(api("/agents/:id"), async ({ params, request }) => {
    const a = agentById(String(params.id));
    if (!a) return notFound();
    const p = (await request.json()) as { level?: AgentLevel; trigger?: string; limits?: AgentLimits };
    if (p.trigger !== undefined) a.trigger = p.trigger;
    if (p.limits !== undefined) a.limits = p.limits;
    let pending = false;
    if (p.level !== undefined) {
      if (p.level > 2 && p.level > a.level) {
        a.pendingLevel = p.level;
        pending = true;
      } else {
        a.level = p.level;
        delete a.pendingLevel;
      }
    }
    return HttpResponse.json({ levelPendingApproval: pending });
  }),
  http.post(api("/agents"), async ({ request }) => {
    const body = (await request.json()) as {
      name?: string;
      dept?: string;
      level?: AgentLevel;
      trigger?: string;
      desc?: string;
      templateId?: string;
    };
    const tpl = agentTemplates.find((t) => t.id === body.templateId);
    const rec = newAgentRecord({
      name: body.name ?? tpl?.name ?? "New agent",
      dept: body.dept ?? tpl?.dept ?? "Billing Operations",
      level: (tpl !== undefined ? Math.min(tpl.level, 2) : (body.level ?? 2)) as AgentLevel,
      trigger: body.trigger ?? "Only when I start it",
      desc: body.desc ?? tpl?.desc ?? "",
    });
    mockAgents.push(rec);
    return HttpResponse.json(toAgentCard(rec), { status: 201 });
  }),
  http.delete(api("/agents/:id"), ({ params }) => {
    const i = mockAgents.findIndex((a) => a.id === params.id);
    if (i >= 0) mockAgents.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(api("/agents/:id/pause"), ({ params }) => {
    const a = agentById(String(params.id));
    if (!a) return notFound();
    a.on = false;
    a.status = "paused";
    return HttpResponse.json({ ok: true, status: a.status });
  }),
  http.post(api("/agents/:id/resume"), ({ params }) => {
    const a = agentById(String(params.id));
    if (!a) return notFound();
    a.on = true;
    a.status = "active";
    return HttpResponse.json({ ok: true, status: a.status });
  }),
  http.post(api("/agents/:id/test-run"), ({ params }) => {
    const a = agentById(String(params.id));
    if (!a) return notFound();
    const r = newRun(a.id, true);
    return HttpResponse.json({ id: r.id }, { status: 201 });
  }),
  http.post(api("/agents/:id/run-now"), ({ params }) => {
    const a = agentById(String(params.id));
    if (!a) return notFound();
    if (a.status === "draft") return HttpResponse.json({ title: "Run a test first" }, { status: 409 });
    const r = newRun(a.id, false);
    a.runs += 1;
    return HttpResponse.json({ id: r.id }, { status: 201 });
  }),

  http.get(api("/runs"), ({ request }) => {
    const agentId = new URL(request.url).searchParams.get("agentId");
    const list = agentId === null ? mockRuns : mockRuns.filter((r) => r.agentId === agentId);
    return HttpResponse.json({ items: list.map(summaryOf) });
  }),
  http.get(api("/runs/:id"), ({ params }) => {
    const r = runById(String(params.id));
    return r ? HttpResponse.json(detailOfRun(r)) : notFound();
  }),
  http.post(api("/runs/:id/approve-step"), async ({ params, request }) => {
    const r = runById(String(params.id));
    if (!r) return notFound();
    const b = (await request.json()) as { index: number; secondApproverId?: string };
    const s = r.steps[b.index];
    if (s?.state !== "waiting") return HttpResponse.json({ title: "Step is not waiting" }, { status: 409 });
    s.state = "done";
    s.out = /SMS/.test(s.title) ? "1,962 sent, 58 failed numbers listed" : "Approved and done";
    r.status = "running";
    r.auto = true;
    r.tickAt = Date.now();
    r.used = [r.used[0] + 2, r.used[1], r.used[2] + 9];
    return HttpResponse.json({ ok: true });
  }),
  http.post(api("/runs/:id/skip-step"), async ({ params, request }) => {
    const r = runById(String(params.id));
    if (!r) return notFound();
    const b = (await request.json()) as { index: number };
    const s = r.steps[b.index];
    if (s === undefined) return notFound();
    s.state = "skipped";
    r.status = "running";
    r.auto = true;
    r.tickAt = Date.now();
    return HttpResponse.json({ ok: true });
  }),
  http.post(api("/runs/:id/stop"), ({ params }) => {
    const r = runById(String(params.id));
    if (!r) return notFound();
    r.status = "stopped";
    r.note = "Stopped by Priya Sen";
    r.steps.forEach((s) => {
      if (s.state !== "done") s.state = "skipped";
    });
    return HttpResponse.json({ ok: true, status: r.status });
  }),
];
