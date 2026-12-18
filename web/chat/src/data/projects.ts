import type {
  Activity,
  ChatSummary,
  Project,
  ProjectFile,
  ProjectMember,
  UserRef,
} from "services/api/types";
import { daysAgo, hoursAgo } from "lib/time";

/** Fixed calendar dates (reference prototype shows "Dec 9"); year is not displayed. */
const on = (month: number, day: number): string => new Date(Date.UTC(2026, month - 1, day, 6, 30)).toISOString();
import { userById } from "data/users";

export type ProjectScope = "mine" | "shared" | "archived";
export type ProjectRole = ProjectMember["role"];

export interface MockProject extends Project {
  scope: ProjectScope;
  /** Display name of the owner (used by global search). */
  owner: string;
  /** Role per member id. */
  roles: Record<string, ProjectRole>;
  files: ProjectFile[];
  activity: Activity[];
  chatList: ChatSummary[];
  /** Used by the chat-area mocks. */
  chats: number;
  /** Alias for global search. */
  sensitivity?: "internal" | "restricted";
}

const u = (id: string): UserRef => {
  const found = userById(id);
  if (found === undefined) throw new Error(`mock user ${id} missing`);
  return found;
};

const file = (
  id: string,
  name: string,
  type: ProjectFile["type"],
  size: string,
  addedBy: string,
  addedAt: string,
): ProjectFile => ({ id, name, type, size, addedBy, addedAt });

const chat = (
  id: string,
  projectId: string,
  title: string,
  previewText: string,
  at: string,
): ChatSummary => ({
  id,
  title,
  previewText,
  projectId,
  when: Date.now() - Date.parse(at) < 86_400_000 ? "today" : Date.now() - Date.parse(at) < 172_800_000 ? "yesterday" : "older",
  updatedAt: at,
});

const act = (actorId: string, text: string, at: string): Activity => ({
  at,
  actor: u(actorId),
  text,
});

const MODEL_ID = "reason";

const build = (
  p: Omit<MockProject, "chats" | "filesCount" | "owner" | "capacity" | "defaults" | "allowMemberPublish"> & {
    cap: number;
  },
): MockProject => {
  const { cap, ...rest } = p;
  const ownerId = Object.entries(rest.roles).find(([, r]) => r === "owner")?.[0] ?? "u1";
  return {
    ...rest,
    owner: u(ownerId).name,
    chats: rest.chatList.length,
    filesCount: rest.files.length,
    capacity: { usedPct: cap },
    defaults: { modelId: MODEL_ID },
    allowMemberPublish: true,
  };
};

const ACTIVITY = [
  act("u7", "added division_master.xlsx", hoursAgo(72)),
  act("u2", "synced the vendor folder", hoursAgo(1)),
  act("u1", "published DGM summary", hoursAgo(2)),
];

export const mockProjects: MockProject[] = [
  build({
    id: "p1",
    name: "Spot Billing Rollout",
    color: "pri",
    desc: "Specs, field-trial findings and vendor correspondence for the handheld spot-billing programme.",
    instr:
      "Answer as a billing operations analyst. Cite the tariff order or SOP section for every rule. Use Indian number formatting (lakh/crore) and the division names from division_master.xlsx.",
    updatedAt: hoursAgo(2),
    starred: true,
    scope: "mine",
    members: [u("u1"), u("u2"), u("u3"), u("u7"), u("u4")],
    roles: { u1: "owner", u2: "editor", u3: "chatter", u7: "chatter", u4: "chatter" },
    cap: 38,
    files: [
      file("f_p1_1", "Tariff Order 2026-27.pdf", "PDF", "4.2 MB", "Priya Sen", "Nov 18"),
      file("f_p1_2", "Meter Reading SOP v3.pdf", "PDF", "1.1 MB", "Priya Sen", "Nov 18"),
      file("f_p1_3", "division_master.xlsx", "XLS", "38 KB", "Ananya Ghosh", "Nov 20"),
      file("f_p1_4", "Spot billing RFP \u2013 technical spec.docx", "DOC", "640 KB", "Arjun Kumar", "Oct 30"),
      file("f_p1_5", "Vendor folder (SharePoint, synced)", "SP", "17 files", "Arjun Kumar", "Synced 1h ago"),
      file("f_p1_6", "Field trial survey responses.csv", "CSV", "210 KB", "Sourav Das", "Dec 1"),
    ],
    activity: ACTIVITY,
    chatList: [
      chat("e11", "p1", "Minutes \u2013 billing review, 11 Dec", "Minutes with decisions, action table and Word file", hoursAgo(6)),
      chat("e14", "p1", "Compare the three handheld bids", "Clarifying question, then scores and ranking", hoursAgo(8)),
      chat("c1", "p1", "Zero-consumption accounts by division", "Drafted DGM summary from Billing DB and SOP", hoursAgo(2)),
      chat("c9", "p1", "Meter-reading exceptions \u00b7 Nov", "Exception codes E04 and E11 rose sharply", hoursAgo(5)),
      chat("c4", "p1", "Compare OCR accuracy by month", "Dashboard: 93.1% \u2192 96.4%", on(12, 9)),
      chat("c11", "p1", "Handheld printer failure log analysis", "Faults grouped by model and firmware", on(12, 4)),
      chat("c12", "p1", "Spot billing process flow", "Diagram of reading-to-delivery steps", on(12, 5)),
      chat("c14", "p1", "Field-trial feedback summary", "Themes from 120 meter-reader responses", on(12, 2)),
    ],
  }),
  build({
    id: "p2",
    name: "Regulatory Filings",
    color: "sec",
    desc: "ARR petitions, commission orders and compliance submissions.",
    instr: "Use a formal tone. Quote regulation numbers exactly. Flag anything that changes a filing deadline.",
    updatedAt: daysAgo(1),
    starred: false,
    scope: "mine",
    members: [u("u1"), u("u5"), u("u6")],
    roles: { u1: "owner", u5: "editor", u6: "chatter" },
    cap: 64,
    files: [
      file("f_p2_1", "ARR Petition FY27 draft.docx", "DOC", "2.3 MB", "Imran Sheikh", "Dec 9"),
      file("f_p2_2", "Commission order \u2013 Nov 2026.pdf", "PDF", "880 KB", "Neha Bose", "Nov 28"),
      file("f_p2_3", "Supply Code 2025 (consolidated).pdf", "PDF", "3.6 MB", "Neha Bose", "Sep 2"),
    ],
    activity: ACTIVITY,
    chatList: [
      chat("c3", "p2", "Tariff revision circular draft", "Circular COM/2026/118 drafted in formal style", daysAgo(1)),
      chat("c10", "p2", "Board note: smart-meter rollout", "Two-page note for the board meeting", on(12, 6)),
    ],
  }),
  build({
    id: "p3",
    name: "Field Ops Knowledge",
    color: "ok",
    desc: "Training material and FAQs for meter readers and field staff.",
    instr: "Write for field staff: short sentences, numbered steps, and a Bengali version when asked.",
    updatedAt: daysAgo(3),
    starred: false,
    scope: "mine",
    members: [u("u1"), u("u4"), u("u10")],
    roles: { u1: "owner", u4: "editor", u10: "chatter" },
    cap: 21,
    files: [
      file("f_p3_1", "Handheld device user guide.pdf", "PDF", "5.1 MB", "Sourav Das", "Nov 2"),
      file("f_p3_2", "Safety checklist.docx", "DOC", "120 KB", "Tapas Dutta", "Oct 12"),
    ],
    activity: ACTIVITY,
    chatList: [chat("c7", "p3", "Field staff training FAQ", "\u201cSync failed\u201d steps for meter readers", on(12, 8))],
  }),
  build({
    id: "p4",
    name: "Vendor Management",
    color: "warn",
    desc: "Contracts, SLAs and performance reviews for IT and field vendors.",
    instr: "When summarising contracts, always list SLA, penalties, term and exit clauses in a table.",
    updatedAt: on(12, 5),
    starred: false,
    scope: "mine",
    members: [u("u1"), u("u2"), u("u8")],
    roles: { u1: "owner", u2: "editor", u8: "chatter" },
    cap: 47,
    files: [
      file("f_p4_1", "HHD_Vendor_SLA_2026.pdf", "PDF", "1.9 MB", "Arjun Kumar", "Dec 4"),
      file("f_p4_2", "Vendor scorecard Q3.xlsx", "XLS", "64 KB", "Vikram Rao", "Oct 8"),
    ],
    activity: ACTIVITY,
    chatList: [
      chat("e9", "p4", "Reply to vendor about late handhelds", "Email draft card", hoursAgo(5)),
      chat("c5", "p4", "Summarise vendor SLA contract", "Uptime 99.5%, penalty capped at 10%", daysAgo(1)),
      chat("c13", "p4", "Vendor reply on offline sync issue", "Email draft, formal style", on(12, 5)),
    ],
  }),
  build({
    id: "p5",
    name: "Revenue Assurance",
    color: "err",
    desc: "Arrears, collection efficiency and leakage analysis.",
    instr: "Prefer SQL against the billing schema. Show query, result table and a one-line takeaway.",
    updatedAt: on(12, 8),
    starred: true,
    scope: "mine",
    members: [u("u1"), u("u3"), u("u8")],
    roles: { u1: "owner", u3: "editor", u8: "chatter" },
    cap: 12,
    files: [file("f_p5_1", "billing_schema.sql", "SQL", "22 KB", "Rina Mondal", "Nov 30")],
    activity: ACTIVITY,
    chatList: [
      chat("e17", "p5", "Analyse collections file FY26", "Python run, KPIs, line and donut charts, Excel output", hoursAgo(10)),
      chat("c2", "p5", "SQL for arrears ageing report", "Query with partial-payment netting", on(12, 8)),
      chat("c40", "p5", "Arrears recovery drive \u2013 September", "Shortlist of 2,400 consumers for the recovery camp", on(9, 15)),
    ],
  }),
  build({
    id: "p6",
    name: "Smart Meter Programme (PMO)",
    color: "sec",
    desc: "Shared by Arjun Kumar \u00b7 programme documents",
    instr: "",
    updatedAt: on(12, 10),
    starred: false,
    scope: "shared",
    members: [u("u2"), u("u1"), u("u6"), u("u8")],
    roles: { u2: "owner", u1: "editor", u6: "chatter", u8: "chatter" },
    cap: 55,
    files: [],
    activity: ACTIVITY,
    chatList: [
      chat("e25", "p6", "Smart-meter rollout plan for 2027", "Timeline, flow and PowerPoint output", on(12, 8)),
      chat("c6", "p6", "Research: smart-meter pilot learnings", "Report from 23 internal sources", on(12, 10)),
    ],
  }),
];

export const projects = mockProjects;
export const projectById = (id: string): MockProject | undefined =>
  mockProjects.find((p) => p.id === id);

/** Card-level view served by `GET /projects?tab=&q=` (no heavy fields). */
export const toProjectSummary = (p: MockProject): Project => ({
  id: p.id,
  name: p.name,
  color: p.color,
  ...(p.desc !== undefined && { desc: p.desc }),
  updatedAt: p.updatedAt,
  members: p.members ?? [],
  ...(p.starred !== undefined && { starred: p.starred }),
  chats: p.chatList.length,
  filesCount: p.files.length,
});

export const filterProjects = (tab: string | null, q: string | null): Project[] => {
  const scope: ProjectScope = tab === "shared" || tab === "archived" ? tab : "mine";
  const needle = (q ?? "").trim().toLowerCase();
  return mockProjects
    .filter((p) => p.scope === scope)
    .filter(
      (p) =>
        needle === "" ||
        p.name.toLowerCase().includes(needle) ||
        (p.desc ?? "").toLowerCase().includes(needle),
    )
    .map(toProjectSummary);
};
