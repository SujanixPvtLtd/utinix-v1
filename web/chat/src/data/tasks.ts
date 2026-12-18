export type MockStepType =
  | "trigger"
  | "system"
  | "ai"
  | "agent"
  | "approval"
  | "task"
  | "notify"
  | "wait"
  | "condition";
export type MockStepState = "done" | "current" | "todo";

export interface MockTaskStep {
  name: string;
  type: MockStepType;
  state: MockStepState;
}

export interface MockTask {
  id: string;
  kind: "approval" | "input";
  title: string;
  workflowName: string;
  runId: string;
  from: string;
  role: string;
  dueAt: string;
  dueSoon?: boolean;
  summary: string;
  status: "todo" | "done";
  doneNote?: string;
  facts: [string, string][];
  checks: [string, string][];
  sampleTitle?: string;
  sampleText?: string;
  choices?: string[];
  /** Name of a second approver required for this approval (I-8: never the requester). */
  secondApprover?: string;
  steps: MockTaskStep[];
}

export interface MockStartedRow {
  id: string;
  title: string;
  workflowName: string;
  when: string;
  at: string;
  status: "In progress" | "Done";
  pct: number;
}

export type MockFieldControl = "text" | "area" | "file" | string[];

export interface MockWorkflowForm {
  i: number;
  title: string;
  workflowName: string;
  desc: string;
  fields: [label: string, control: MockFieldControl][];
  nextSteps: string[];
}

export const mockTasks: MockTask[] = [
  {
    id: "t1",
    kind: "approval",
    title: "Approve the arrears notice batch",
    workflowName: "Arrears and disconnection notice",
    runId: "W-1047",
    from: "Schedule · 1st of the month",
    role: "Revenue officer · approver",
    dueAt: "Today, 17:00",
    dueSoon: true,
    summary:
      "1,962 notices for accounts with arrears above ₹50,000 older than 60 days. Drafted in the consumer’s language.",
    status: "todo",
    secondApprover: "Tapas Dutta",
    facts: [
      ["Notices", "1,962"],
      ["Total arrears", "₹ 18.4 crore"],
      ["Languages", "Bengali 1,410 · Hindi 302 · English 250"],
      ["Left out", "41 accounts with a court case (legal register)"],
    ],
    checks: [
      ["Every notice cites Section 56 and gives 15 clear days", "Pass"],
      ["Amounts match the billing system", "Pass"],
      ["No other consumer’s details in any notice", "Pass"],
      ["Second approver needed (over 500 notices)", "Tapas Dutta"],
    ],
    sampleTitle: "Sample notice (1 of 1,962)",
    sampleText:
      "Dear Consumer,\nOur records show ₹ 62,480 outstanding on account 1100458921 for more than 60 days. Under Section 56 of the Electricity Act, 2003, please pay within 15 days, failing which supply may be disconnected. Pay online, at any cash counter, or call 1912.\n— Revenue Officer, North Division",
    steps: [
      { name: "Every month", type: "trigger", state: "done" },
      { name: "List arrears above ₹50,000", type: "system", state: "done" },
      { name: "Draft Section 56 notices", type: "ai", state: "done" },
      { name: "Approve the batch", type: "approval", state: "current" },
      { name: "Send notices", type: "notify", state: "todo" },
      { name: "Wait 15 days", type: "wait", state: "todo" },
      { name: "Still unpaid?", type: "condition", state: "todo" },
    ],
  },
  {
    id: "t2",
    kind: "approval",
    title: "Approve reply and bill revision",
    workflowName: "Billing complaint routing",
    runId: "W-1048",
    from: "Call centre · CMP-55120",
    role: "Approver",
    dueAt: "Dec 16",
    summary:
      "High-bill complaint for consumer 1100234567. The agent found an estimated reading after a meter fault and proposes a revision.",
    status: "todo",
    facts: [
      ["Consumer", "1100234567 · Domestic"],
      ["Bill", "Nov 2026 · ₹ 4,210"],
      ["Proposed", "₹ 1,860 (−₹ 2,350)"],
      ["Reason", "Reading estimated (code E07) while meter was faulty"],
    ],
    checks: [
      ["Revision follows the estimated-reading rule", "Pass"],
      ["Reply cites sources", "Pass"],
      ["Consumer data only for this account", "Pass"],
    ],
    sampleTitle: "Draft reply",
    sampleText:
      "Dear Mr. Banerjee,\nYour November bill used an estimated reading because your meter was faulty (replaced on 18 Nov). We have revised it using your average consumption: ₹ 1,860 instead of ₹ 4,210. The revised bill will reach you by SMS. — Customer Care",
    steps: [
      { name: "Complaint received", type: "trigger", state: "done" },
      { name: "Classify the complaint", type: "ai", state: "done" },
      { name: "Check the reading and bill", type: "agent", state: "done" },
      { name: "Draft the reply", type: "ai", state: "done" },
      { name: "Approve reply and bill revision", type: "approval", state: "current" },
      { name: "Revise the bill", type: "system", state: "todo" },
      { name: "Reply to the consumer", type: "notify", state: "todo" },
    ],
  },
  {
    id: "t3",
    kind: "input",
    title: "Confirm the complaint category",
    workflowName: "Billing complaint routing",
    runId: "W-1049",
    from: "Consumer portal · CMP-55133",
    role: "Section officer",
    dueAt: "Tomorrow",
    summary:
      "The AI was not sure (72%) whether this is a wrong reading or a payment not updated. Pick one so it goes to the right place.",
    status: "todo",
    facts: [
      ["Consumer", "1100871203 · Commercial"],
      ["Complaint", "“Paid on 2 Dec but bill still shows due, and units look high.”"],
      ["AI best guess", "Payment not updated (72%)"],
    ],
    checks: [],
    choices: [
      "Payment not updated",
      "Wrong reading",
      "Both: split into two complaints",
      "Not a billing complaint",
    ],
    steps: [
      { name: "Complaint received", type: "trigger", state: "done" },
      { name: "Classify the complaint", type: "ai", state: "done" },
      { name: "Confirm the category", type: "task", state: "current" },
      { name: "Route and resolve", type: "task", state: "todo" },
      { name: "Reply to the consumer", type: "notify", state: "todo" },
    ],
  },
  {
    id: "t4",
    kind: "approval",
    title: "Approve the deficiency letter",
    workflowName: "New connection application",
    runId: "W-1039",
    from: "Consumer portal · APP/26/8790",
    role: "Approver",
    dueAt: "Dec 10",
    summary: "Ownership proof missing.",
    status: "done",
    doneNote: "Approved Dec 10 · letter sent",
    facts: [],
    checks: [],
    steps: [],
  },
];

export const mockStarted: MockStartedRow[] = [
  {
    id: "st1",
    title: "New connection · APP/26/8821",
    workflowName: "New connection application",
    when: "Today 11:05",
    at: "Site inspection · Sourav Das (JE) · due Dec 17",
    status: "In progress",
    pct: 45,
  },
  {
    id: "st2",
    title: "Billing complaint · CMP-55098",
    workflowName: "Billing complaint routing",
    when: "Dec 9",
    at: "Finished · bill revised, consumer told",
    status: "Done",
    pct: 100,
  },
  {
    id: "st3",
    title: "Tender compliance check · T-26-114",
    workflowName: "Tender technical evaluation",
    when: "Dec 9",
    at: "Committee member reviews · Neha Bose · due Dec 16",
    status: "In progress",
    pct: 60,
  },
];

export const mockWorkflowForms: MockWorkflowForm[] = [
  {
    i: 0,
    title: "New connection application",
    workflowName: "New connection application",
    desc: "Document check, inspection, demand note, payment and release of supply.",
    fields: [
      ["Application number", "text"],
      ["Consumer category", ["Domestic", "Commercial", "Industrial", "Agricultural"]],
      ["Load applied (kW)", "text"],
      ["Documents", "file"],
    ],
    nextSteps: [
      "AI reads the application and checks documents against the supply code",
      "JE inspects the site (3 days)",
      "AE approves the demand note; you get a payment link",
      "After payment, meter installed and supply released",
    ],
  },
  {
    i: 1,
    title: "Report a billing complaint",
    workflowName: "Billing complaint routing",
    desc: "Classify, check and resolve within the supply-code time.",
    fields: [
      ["Consumer number", "text"],
      ["What is wrong", ["High bill", "Wrong reading", "No bill", "Payment not updated", "Meter fault"]],
      ["Details", "area"],
      ["Attachments", "file"],
    ],
    nextSteps: [
      "AI classifies it",
      "High bill or wrong reading: an agent checks the reading",
      "AE approves the reply",
      "Consumer told by SMS",
    ],
  },
  {
    i: 2,
    title: "Request a tender compliance check",
    workflowName: "Tender technical evaluation",
    desc: "Compliance matrix for every bid, then committee review.",
    fields: [
      ["Tender number", "text"],
      ["Bid documents collection", ["Tender documents"]],
      ["Deadline", "text"],
    ],
    nextSteps: [
      "AI builds the compliance matrix",
      "Committee member reviews (3 days)",
      "Chair signs",
      "Saved to the e-Office file",
    ],
  },
  {
    i: 3,
    title: "Report a faulty meter",
    workflowName: "Faulty meter replacement",
    desc: "History check, approval and a work order.",
    fields: [
      ["Consumer number", "text"],
      ["Meter number", "text"],
      ["Last reading", "text"],
      ["Photo", "file"],
    ],
    nextSteps: ["Reading history checked", "JE approves (2 days)", "Work order created"],
  },
];

export const workflowTasks = mockTasks;
export const workflowForms = mockWorkflowForms;

export const taskById = (id: string): MockTask | undefined => mockTasks.find((t) => t.id === id);

export interface DecideOutcome {
  ok: boolean;
  error?: string;
  message: string;
}

const verb: Record<string, string> = {
  approve: "Approved",
  reject: "Rejected",
  sendBack: "Sent back",
  submit: "Submitted",
};

/** Apply a decision to a task in memory. Rejects and send-back need a comment. */
export const applyDecision = (
  id: string,
  decision: string,
  comment: string,
  choice: string | undefined,
): DecideOutcome => {
  const t = taskById(id);
  if (t === undefined) return { ok: false, error: "not_found", message: "Task not found" };
  if (t.status === "done") return { ok: false, error: "already_done", message: "Task already decided" };
  const label = verb[decision] ?? "Decided";
  if ((decision === "reject" || decision === "sendBack") && comment.trim() === "") {
    return { ok: false, error: "comment_required", message: "Add a comment first" };
  }
  if (decision === "submit" && t.choices !== undefined && (choice === undefined || choice === "")) {
    return { ok: false, error: "choice_required", message: "Pick one first" };
  }
  const second =
    decision === "approve" && t.secondApprover !== undefined
      ? ` · waiting for ${t.secondApprover} as second approver`
      : "";
  const quoted = comment.trim() === "" ? "" : ` · “${comment.trim()}”`;
  const picked = choice !== undefined && choice !== "" ? ` · ${choice}` : "";
  t.status = "done";
  t.doneNote = `${label} by you just now${picked}${quoted}${second}`;
  return {
    ok: true,
    message:
      decision === "submit" ? "Sent on · routed to the right section" : `${label} · recorded in the workflow`,
  };
};

export const startWorkflow = (i: number): MockStartedRow | undefined => {
  const f = mockWorkflowForms.find((x) => x.i === i);
  if (f === undefined) return undefined;
  const row: MockStartedRow = {
    id: `st${Date.now().toString(36)}`,
    title: `${f.title} · just now`,
    workflowName: f.workflowName,
    when: "Just now",
    at: `${f.nextSteps[0] ?? "Starting"} · running`,
    status: "In progress",
    pct: 8,
  };
  mockStarted.unshift(row);
  return row;
};
