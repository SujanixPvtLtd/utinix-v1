export const mockTasks = [
  {
    id: "t_1",
    title: "Approve: suspend account C-0043-291",
    workflowName: "Account suspension",
    kind: "approval" as const,
    from: "Billing agent",
    dueAt: "Due today",
    priority: "high" as const,
    status: "todo" as const,
  },
  {
    id: "t_2",
    title: "Draft reply to Ward 12 outage petition",
    workflowName: "Citizen correspondence",
    kind: "input" as const,
    from: "Field digest agent",
    dueAt: "Tomorrow",
    priority: "medium" as const,
    status: "started" as const,
  },
  {
    id: "t_3",
    title: "Review rate variance report",
    workflowName: "Variance sign-off",
    kind: "approval" as const,
    from: "Reconciliation sweeper",
    dueAt: "Done",
    priority: "low" as const,
    status: "done" as const,
  },
];

export const mockWorkflowForms = [
  {
    i: 1,
    title: "File a disconnection complaint",
    desc: "Give the citizen's details; our team will acknowledge and route it.",
    fields: [
      ["Consumer number", "text"],
      ["Reason", "area"],
      ["Photo evidence", "file"],
      ["Urgency", ["Low", "Normal", "High"]],
    ],
    nextSteps: ["Triage", "Field visit", "Reply"],
  },
  {
    i: 2,
    title: "Raise a tariff query",
    desc: "For bulk consumers only.",
    fields: [
      ["Account ID", "text"],
      ["Query", "area"],
    ],
    nextSteps: ["Tariff team review", "Response"],
  },
];

export const workflowTasks = mockTasks;
export const workflowForms = mockWorkflowForms;
