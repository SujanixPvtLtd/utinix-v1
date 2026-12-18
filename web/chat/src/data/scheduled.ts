import { mockProjects } from "data/projects";

export type ScheduleRepeat = "once" | "weekday" | "daily" | "weekly" | "monthly";

export interface MockRun {
  status: "ok" | "err";
  when: string;
  summary: string;
}

export interface MockScheduled {
  id: string;
  name: string;
  sched: string;
  repeat: ScheduleRepeat;
  time: string;
  projectId: string;
  projectName: string;
  on: boolean;
  nextAt: string;
  lastStatus: "ok" | "err";
  lastAt: string;
  prompt: string;
  notify: string[];
  runs: MockRun[];
}

export interface ScheduledInput {
  name: string;
  prompt: string;
  repeat: ScheduleRepeat;
  time: string;
  /** ISO date (YYYY-MM-DD), only used when repeat is "once". */
  date?: string;
  projectId: string;
  notify: string[];
}

const repeatLabel: Record<ScheduleRepeat, string> = {
  once: "Once",
  weekday: "Weekdays",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly on the 1st",
};

/** "08:30" -> "8:30 AM", "16:00" -> "4:00 PM". */
const clock12 = (hhmm: string): string => {
  const [h = "0", m = "00"] = hhmm.split(":");
  const hour = Number(h);
  return `${String(hour % 12 === 0 ? 12 : hour % 12)}:${m} ${hour < 12 ? "AM" : "PM"}`;
};

/** Reference dashboard numbers (mock only; the real figures come from Proof/Pulse). */
export const scheduledStats = { succeededPct: 96, runsThisMonth: 47, deliveryChannels: 3 };

const projectName = (id: string): string => mockProjects.find((p) => p.id === id)?.name ?? "General";

export const mockScheduled: MockScheduled[] = [
  {
    id: "t1", name: "Daily zero-consumption alert", sched: "Weekdays at 8:30 AM", repeat: "weekday", time: "08:30",
    projectId: "p_spot", projectName: projectName("p_spot"), on: true, nextAt: "Mon 8:30 AM", lastStatus: "ok", lastAt: "Today 8:30 AM",
    prompt: "Check yesterday’s readings for new zero-consumption accounts with low OCR confidence. Post a short summary to the Billing Ops Teams channel and list the top 5 routes.",
    notify: ["Teams", "In-app"],
    runs: [
      { status: "ok", when: "Today 8:30 AM", summary: "38 new accounts; 4 routes flagged" },
      { status: "ok", when: "Yesterday 8:30 AM", summary: "41 new accounts" },
      { status: "err", when: "Dec 9 8:30 AM", summary: "Billing DB timeout – retried at 8:45" },
      { status: "ok", when: "Dec 8 8:30 AM", summary: "29 new accounts" },
    ],
  },
  {
    id: "t2", name: "Weekly collection-efficiency digest", sched: "Mondays at 9:00 AM", repeat: "weekly", time: "09:00",
    projectId: "p_revenue", projectName: projectName("p_revenue"), on: true, nextAt: "Mon 9:00 AM", lastStatus: "ok", lastAt: "Dec 7 9:00 AM",
    prompt: "Compute collection efficiency by division for last week, compare with the target of 98%, and email me a one-page digest.",
    notify: ["Email"],
    runs: [
      { status: "ok", when: "Dec 7 9:00 AM", summary: "Efficiency 96.8%, 3 divisions below target" },
      { status: "ok", when: "Nov 30 9:00 AM", summary: "Efficiency 97.4%" },
    ],
  },
  {
    id: "t3", name: "Month-end OCR accuracy report", sched: "Monthly on the 1st at 7:00 AM", repeat: "monthly", time: "07:00",
    projectId: "p_spot", projectName: projectName("p_spot"), on: true, nextAt: "Jan 1 7:00 AM", lastStatus: "ok", lastAt: "Dec 1 7:00 AM",
    prompt: "Refresh the OCR accuracy dashboard with last month’s data and summarise changes.",
    notify: ["In-app"],
    runs: [{ status: "ok", when: "Dec 1 7:00 AM", summary: "Dashboard refreshed: 96.4%" }],
  },
  {
    id: "t4", name: "Regulatory deadline watch", sched: "Fridays at 4:00 PM", repeat: "weekly", time: "16:00",
    projectId: "p_reg", projectName: projectName("p_reg"), on: false, nextAt: "Paused", lastStatus: "ok", lastAt: "Nov 28 4:00 PM",
    prompt: "Scan new commission orders in SharePoint and list any filing deadlines in the next 30 days.",
    notify: ["In-app"],
    runs: [{ status: "ok", when: "Nov 28 4:00 PM", summary: "No new deadlines" }],
  },
];

export const scheduledTasks = mockScheduled;

export const scheduledById = (id: string): MockScheduled | undefined => mockScheduled.find((s) => s.id === id);

export const listScheduled = (tab: string): MockScheduled[] =>
  mockScheduled.filter((s) => (tab === "paused" ? !s.on : tab === "active" ? s.on : true));

const apply = (s: MockScheduled, v: ScheduledInput): void => {
  s.name = v.name;
  s.prompt = v.prompt;
  s.repeat = v.repeat;
  s.time = v.time;
  s.sched =
    v.repeat === "once" && v.date !== undefined && v.date !== ""
      ? `Once on ${v.date} at ${clock12(v.time)}`
      : `${repeatLabel[v.repeat]} at ${clock12(v.time)}`;
  s.projectId = v.projectId;
  s.projectName = projectName(v.projectId);
  s.notify = v.notify;
};

export const createScheduled = (v: ScheduledInput): MockScheduled => {
  const s: MockScheduled = {
    id: `t${Date.now().toString(36)}`, name: "", sched: "", repeat: v.repeat, time: v.time, projectId: v.projectId,
    projectName: "", on: true, nextAt: "Next scheduled slot", lastStatus: "ok", lastAt: "—", prompt: "", notify: [], runs: [],
  };
  apply(s, v);
  mockScheduled.unshift(s);
  return s;
};

export const updateScheduled = (id: string, v: ScheduledInput): MockScheduled | undefined => {
  const s = scheduledById(id);
  if (s !== undefined) apply(s, v);
  return s;
};

export const toggleScheduled = (id: string, on: boolean): MockScheduled | undefined => {
  const s = scheduledById(id);
  if (s !== undefined) {
    s.on = on;
    s.nextAt = on ? "Next scheduled slot" : "Paused";
  }
  return s;
};

export const runScheduledNow = (id: string): MockScheduled | undefined => {
  const s = scheduledById(id);
  if (s !== undefined) {
    s.runs.unshift({ status: "ok", when: "Just now", summary: "Manual run completed" });
    s.lastStatus = "ok";
    s.lastAt = "Just now";
  }
  return s;
};

export const deleteScheduled = (id: string): boolean => {
  const i = mockScheduled.findIndex((s) => s.id === id);
  if (i < 0) return false;
  mockScheduled.splice(i, 1);
  return true;
};
