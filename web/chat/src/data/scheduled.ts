export interface MockRun {
  id: string;
  at: string;
  status: "ok" | "err";
  summary?: string;
}

export interface MockScheduled {
  id: string;
  name: string;
  sched: string;
  projectName: string;
  on: boolean;
  nextAt: string;
  lastStatus: "ok" | "err";
  runs: MockRun[];
}

export const mockScheduled: MockScheduled[] = [
  { id: "s_daily_outage", name: "Daily outage digest", sched: "Every weekday 09:00", projectName: "Field Ops Digest", on: true, nextAt: "Tomorrow 09:00", lastStatus: "ok", runs: [] },
  { id: "s_weekly_reco", name: "Weekly reconciliation", sched: "Monday 08:00", projectName: "Revenue", on: true, nextAt: "Mon 08:00", lastStatus: "ok", runs: [] },
  { id: "s_paused", name: "Monthly tariff summary", sched: "1st of month 09:00", projectName: "Tariff Advisory 2026", on: false, nextAt: "—", lastStatus: "ok", runs: [] },
];

export const scheduledTasks = mockScheduled;
