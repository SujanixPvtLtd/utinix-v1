import type { AgentCardData } from "components/sections/agents/AgentCard";
import type { AgentLevel } from "components/sections/agents/AgentLevelChip";
import type { RunStep } from "components/sections/agents/RunStepRow";
import type {
  AgentLimits,
  AgentPlanStep,
  AgentTemplate,
  AgentToolRow,
  RunStatus,
} from "services/api/agents";

export interface AgentRecord extends AgentCardData {
  desc: string;
  plan: AgentPlanStep[];
  tools: AgentToolRow[];
  limits: AgentLimits;
  pendingLevel?: AgentLevel;
}

const s = (title: string, kind: AgentPlanStep["kind"], tool: string, out: string): AgentPlanStep => ({
  title,
  kind,
  tool,
  out,
});
const lim = (a: number, b: number, c: number, d: number): AgentLimits => ({
  maxSteps: a,
  maxMinutes: b,
  maxCostINR: c,
  maxRecords: d,
});

export const mockAgents: AgentRecord[] = [
  {
    id: "ag1",
    name: "Arrears follow-up",
    dept: "Commercial",
    level: 3,
    trigger: "Every Monday, 9:00",
    status: "active",
    on: true,
    runs: 23,
    ok: 96,
    savedText: "6 h a week",
    desc: "Finds consumers with arrears above ₹50,000, leaves out disputed and court cases, drafts reminders in each consumer's language and asks before sending.",
    tools: [
      { system: "Billing DB replica", action: "Read", permitted: "No" },
      { system: "Legal case register", action: "Read", permitted: "No" },
      { system: "SMS gateway", action: "Send", permitted: "Yes, second approver above 500" },
    ],
    limits: lim(40, 20, 150, 5000),
    plan: [
      s("Find consumers with arrears above ₹50,000", "read", "Billing DB, query", "2,184 consumers"),
      s("Leave out disputed and court cases", "read", "Legal case register", "1,962 left"),
      s("Group by preferred language", "read", "Consumer master", "EN 412, BN 1,288, HI 262"),
      s("Draft reminder notices", "think", "Approved templates", "1,962 drafts"),
      s("Check every notice", "check", "Guardrails", "All passed, 0 masked"),
      s("Send SMS to 1,962 consumers", "write", "SMS gateway, send", ""),
      s("Write a summary for the DGM", "think", "Document", "Summary ready"),
    ],
  },
  {
    id: "ag2",
    name: "Exception queue triage",
    dept: "Billing Operations",
    level: 3,
    trigger: "Every day, 8:30",
    status: "active",
    on: true,
    runs: 41,
    ok: 98,
    savedText: "11 h a week",
    desc: "Sorts the spot-billing exception queue, re-reads meter photos with low OCR confidence, and assigns each case to the right section with a reason.",
    tools: [
      { system: "Billing DB replica", action: "Read", permitted: "No" },
      { system: "OCR meter-read service", action: "Read", permitted: "No" },
      { system: "Exception queue", action: "Assign", permitted: "Yes, plan approval" },
    ],
    limits: lim(60, 30, 200, 3000),
    plan: [
      s("Load today's exception queue", "read", "Billing DB, query", "1,368 cases"),
      s("Re-read photos with confidence below 0.8", "read", "OCR service", "412 re-read, 288 fixed"),
      s("Match each case to an exception code", "think", "Meter Reading SOP v3", "9 codes"),
      s("Check assignments", "check", "Guardrails", "All passed"),
      s("Assign cases to sections", "write", "Exception queue, assign", ""),
      s("Post a summary in Teams", "write", "Teams, Billing Ops", ""),
    ],
  },
  {
    id: "ag3",
    name: "Zero-consumption check",
    dept: "Revenue",
    level: 2,
    trigger: "1st of every month",
    status: "active",
    on: true,
    runs: 11,
    ok: 100,
    savedText: "14 h a month",
    desc: "Looks at meter photos, past bills and site notes for accounts reading zero, and prepares a ranked site-visit list for section officers.",
    tools: [
      { system: "Billing DB replica", action: "Read", permitted: "No" },
      { system: "OCR meter-read service", action: "Read", permitted: "No" },
      { system: "Field work orders", action: "Create", permitted: "Yes, each order" },
    ],
    limits: lim(50, 30, 150, 6000),
    plan: [
      s("List accounts with zero units, three months running", "read", "Billing DB, query", "4,812 accounts"),
      s("Check each meter photo", "read", "OCR service", "310 photos unclear"),
      s("Rank by likely loss", "think", "Model", "Top 600 ranked"),
      s("Create site-visit work orders", "write", "Field work orders", ""),
    ],
  },
  {
    id: "ag4",
    name: "Monthly MIS pack",
    dept: "Billing Operations",
    level: 4,
    trigger: "2nd working day of the month",
    status: "active",
    on: true,
    runs: 9,
    ok: 100,
    savedText: "1 day a month",
    desc: "Builds the monthly MIS workbook and the one-page DGM summary from the billing replica, in the usual format, and saves them to the project.",
    tools: [
      { system: "Billing DB replica", action: "Read", permitted: "No" },
      { system: "Project files", action: "Save", permitted: "No, own project only" },
    ],
    limits: lim(30, 15, 100, 0),
    plan: [
      s("Pull billing and collection figures", "read", "Billing DB, 6 queries", "24.8 lakh consumers"),
      s("Build the MIS workbook", "think", "Template v4", "5 sheets"),
      s("Write the DGM summary", "think", "House style", "1 page"),
      s("Save to the project", "write", "Project files", ""),
    ],
  },
  {
    id: "ag5",
    name: "Vendor delivery chaser",
    dept: "Procurement",
    level: 1,
    trigger: "When a delivery date passes",
    status: "draft",
    on: false,
    runs: 0,
    ok: 0,
    savedText: "-",
    desc: "When a purchase order passes its delivery date, drafts a reminder citing the contract clause, for you to review and send.",
    tools: [
      { system: "Purchase orders", action: "Read", permitted: "No" },
      { system: "Contracts", action: "Read", permitted: "No" },
      { system: "Outlook", action: "Draft email", permitted: "You send it" },
    ],
    limits: lim(20, 10, 50, 50),
    plan: [
      s("Find late purchase orders", "read", "ERP, purchase orders", "3 late"),
      s("Find the delay clause in each contract", "read", "Contracts", "3 clauses"),
      s("Draft reminders", "think", "House style", "3 drafts"),
      s("Put drafts in your Outlook", "write", "Outlook, drafts", ""),
    ],
  },
];

export const agentById = (id: string): AgentRecord | undefined => mockAgents.find((a) => a.id === id);

export const toAgentCard = (a: AgentRecord): AgentCardData => ({
  id: a.id,
  name: a.name,
  dept: a.dept,
  level: a.level,
  trigger: a.trigger,
  status: a.status,
  on: a.on,
  runs: a.runs,
  ok: a.ok,
  savedText: a.savedText,
});

export const agentTemplates: AgentTemplate[] = [
  { id: "tpl1", name: "Tender compliance matrix", dept: "Procurement", level: 1, icon: "material-symbols:layers-outline-rounded", desc: "Reads every bid against the RFP, builds the compliance matrix, flags deviations and drafts clarification letters. The committee decides." },
  { id: "tpl2", name: "RTI reply", dept: "Secretariat", level: 2, icon: "material-symbols:description-outline-rounded", desc: "Finds the records an RTI application asks for, drafts the reply within the 30-day limit and routes it to the information officer." },
  { id: "tpl3", name: "Invoice three-way match", dept: "Finance", level: 3, icon: "material-symbols:fact-check-outline-rounded", desc: "Matches each invoice to its purchase order and goods receipt, flags mismatches and prepares the payment note. Never releases payment." },
  { id: "tpl4", name: "Regulatory watch", dept: "Regulatory", level: 4, icon: "material-symbols:menu-book-outline-rounded", desc: "Checks the commission's site each week, summarises new orders and lists the circulars and assistants they affect." },
  { id: "tpl5", name: "New-connection backlog", dept: "Commercial", level: 2, icon: "material-symbols:schedule-outline-rounded", desc: "Finds applications pending past the supply-code limit and reminds the section officers, with the list attached." },
  { id: "tpl6", name: "Outage communication", dept: "Operations", level: 2, icon: "material-symbols:send-outline-rounded", desc: "When a planned shutdown is entered, drafts SMS in three languages for the affected feeders and asks before sending." },
  { id: "tpl7", name: "Attendance reconciliation", dept: "Human Resources", level: 2, icon: "material-symbols:groups-outline-rounded", desc: "Compares biometric attendance with leave records each month and drafts queries for mismatches." },
  { id: "tpl8", name: "IT ticket triage", dept: "IT", level: 3, icon: "material-symbols:dns-outline-rounded", desc: "Reads new tickets, checks known errors, adds the fix if one exists and routes the rest to the right team." },
];

export interface RunRecord {
  id: string;
  agentId: string;
  startedAt: string;
  by: string;
  status: RunStatus;
  steps: RunStep[];
  used: [number, number, number];
  outputs: Array<{ filename: string; type: string; detail: string }>;
  test: boolean;
  note?: string;
  planOk: boolean;
  /** when true, the run advances by itself on each read; seeded demo runs stay put */
  auto: boolean;
  tickAt: number;
}

const mkRun = (
  id: string,
  agentId: string,
  startedAt: string,
  by: string,
  status: RunStatus,
  upto: number,
  extra: Partial<RunRecord> = {},
): RunRecord => {
  const a = agentById(agentId);
  const steps: RunStep[] = (a?.plan ?? []).map((p, i) => ({
    title: p.title,
    kind: p.kind,
    tool: p.tool,
    out: i < upto ? p.out : "",
    state: i < upto ? "done" : "todo",
  }));
  return {
    id,
    agentId,
    startedAt,
    by,
    status,
    steps,
    used: [upto * 2, Math.max(1, upto), Math.round(upto * 5.5)],
    outputs: [],
    test: false,
    planOk: false,
    auto: false,
    tickAt: Date.now(),
    ...extra,
  };
};

const seedRuns = (): RunRecord[] => {
  const r1 = mkRun("r1", "ag1", "Today 09:00", "Schedule", "waitingForYou", 5);
  const r1s = r1.steps[5];
  if (r1s) r1s.state = "waiting";
  const r2 = mkRun("r2", "ag2", "Today 08:30", "Schedule", "running", 2);
  const r2s = r2.steps[2];
  if (r2s) r2s.state = "running";
  const r3 = mkRun("r3", "ag4", "Dec 2, 07:00", "Schedule", "completed", 4, {
    outputs: [
      { filename: "Monthly MIS - Nov 2026.xlsx", type: "XLS", detail: "5 sheets" },
      { filename: "DGM summary - Nov 2026.docx", type: "DOC", detail: "1 page" },
    ],
  });
  const r4 = mkRun("r4", "ag3", "Dec 1, 06:00", "Schedule", "completed", 4, {
    outputs: [{ filename: "Site visits - Dec.xlsx", type: "XLS", detail: "600 accounts" }],
  });
  const r5 = mkRun("r5", "ag1", "Dec 8, 09:00", "Schedule", "completed", 7, {
    outputs: [{ filename: "Arrears reminders - summary.docx", type: "DOC", detail: "1,904 sent" }],
  });
  const r6 = mkRun("r6", "ag2", "Dec 11, 08:30", "Schedule", "stopped", 3, {
    note: "Stopped by Priya Sen - exception codes were being revised",
  });
  r6.steps.forEach((st) => {
    if (st.state === "todo") st.state = "skipped";
  });
  return [r1, r2, r3, r4, r5, r6];
};

export const mockRuns: RunRecord[] = seedRuns();

export const runById = (id: string): RunRecord | undefined => mockRuns.find((r) => r.id === id);

export const newRun = (agentId: string, test: boolean): RunRecord => {
  const id = `${test ? "t" : "r"}${Date.now().toString(36).slice(-5)}`;
  const run = mkRun(id, agentId, "Just now", "Priya Sen", "running", 0, { test, planOk: true, auto: true });
  mockRuns.unshift(run);
  return run;
};

export const newAgentRecord = (body: {
  name: string;
  dept: string;
  level: AgentLevel;
  trigger: string;
  desc: string;
  plan?: string[];
}): AgentRecord => ({
  id: `ag${Date.now().toString(36).slice(-5)}`,
  name: body.name,
  dept: body.dept,
  level: body.level,
  trigger: body.trigger,
  status: "draft",
  on: false,
  runs: 0,
  ok: 0,
  savedText: "-",
  desc: body.desc,
  tools: [
    { system: "Document search", action: "Read", permitted: "No" },
    { system: "Outlook", action: "Draft email", permitted: "You send it" },
  ],
  limits: lim(30, 15, 100, 500),
  plan:
    body.plan !== undefined
      ? body.plan.map((t, i) =>
          s(t, (["read", "read", "think", "check", "write"] as const)[i] ?? "think", ["Billing DB, query", "Consumer master", "Model", "Guardrails", "Outlook, send"][i] ?? "Model", "Done"),
        )
      : [
          s("Gather the records", "read", "Your collections", "Found"),
          s("Work through each item", "think", "Model", "Done"),
          s("Check the results", "check", "Guardrails", "All passed"),
          s("Prepare the output for you", "write", "Project files", ""),
        ],
});
