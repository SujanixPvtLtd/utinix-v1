export interface MockAgentPlanStep {
  id: string;
  title: string;
  state: "todo" | "running" | "done" | "failed";
}

export interface MockAgent {
  id: string;
  name: string;
  level: "L1" | "L2" | "L3";
  owner: string;
  runs: number;
  successPct: number;
  lastRunAt: string;
  description: string;
  dept?: string;
  on?: boolean;
  status?: "draft" | "active" | "paused";
  plan: MockAgentPlanStep[];
}

const basePlan: MockAgentPlanStep[] = [
  { id: "s1", title: "Pull inputs", state: "todo" },
  { id: "s2", title: "Decide eligibility", state: "todo" },
  { id: "s3", title: "Send notice", state: "todo" },
];

export const mockAgents: MockAgent[] = [
  {
    id: "ag_disp_notice",
    name: "Dispatch disconnection notices",
    level: "L2",
    owner: "You",
    runs: 142,
    successPct: 96,
    lastRunAt: "2 h ago",
    description: "Schedules and sends the first disconnection notice via SMS and email.",
    dept: "Billing Operations",
    on: true,
    status: "active",
    plan: basePlan,
  },
  {
    id: "ag_outage_triage",
    name: "Outage ticket triage",
    level: "L1",
    owner: "Priya N",
    runs: 320,
    successPct: 98,
    lastRunAt: "11 min ago",
    description: "Categorizes outage tickets and routes to the right crew.",
    dept: "Field Operations",
    on: true,
    status: "active",
    plan: basePlan,
  },
  {
    id: "ag_reco",
    name: "Reconciliation sweeper",
    level: "L3",
    owner: "You",
    runs: 37,
    successPct: 91,
    lastRunAt: "Yesterday",
    description: "Reconciles payment reports against bank statements and files variance tickets.",
    dept: "Finance",
    on: false,
    status: "paused",
    plan: basePlan,
  },
];

// Aliases used by handlers
export const agents = mockAgents;

export const agentTemplates: Array<{ id: string; name: string; description: string }> = [
  { id: "tpl_notice", name: "Notice sender", description: "Send structured notices to a cohort." },
  { id: "tpl_reco", name: "Reconciler", description: "Reconcile two record sets and raise variances." },
  { id: "tpl_summary", name: "Daily summary", description: "Summarize activity and email it to a role." },
];

export const agentById = (id: string): MockAgent | undefined =>
  mockAgents.find((a) => a.id === id);

export interface MockRun {
  id: string;
  agentId: string;
  startedAt: string;
  status: "running" | "completed" | "failed" | "stopped";
  steps: MockAgentPlanStep[];
  used: { steps: number; minutes: number; costINR: number };
  outputs: Array<{ id: string; label: string }>;
}

export const runs: MockRun[] = [
  {
    id: "run_001",
    agentId: "ag_disp_notice",
    startedAt: "2026-12-14T09:00:00Z",
    status: "completed",
    steps: basePlan.map((s) => ({ ...s, state: "done" })),
    used: { steps: 3, minutes: 4, costINR: 2 },
    outputs: [],
  },
];

export const runById = (id: string): MockRun | undefined =>
  runs.find((r) => r.id === id);
