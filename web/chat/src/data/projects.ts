import type {
  Activity,
  ChatSummary,
  Project,
  ProjectFile,
  ProjectMember,
  UserRef,
} from "services/api/types";
import { daysAgo, hoursAgo } from "lib/time";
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
  hours: number,
): ChatSummary => ({
  id,
  title,
  previewText,
  projectId,
  when: hours < 24 ? "today" : hours < 48 ? "yesterday" : "older",
  updatedAt: hoursAgo(hours),
});

const act = (actorId: string, text: string, hours: number): Activity => ({
  at: hoursAgo(hours),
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

export const mockProjects: MockProject[] = [
  build({
    id: "p_spot",
    name: "Spot Billing Rollout",
    color: "pri",
    desc: "Specs, field-trial findings and vendor correspondence for the handheld spot-billing programme.",
    instr:
      "Answer as a billing operations analyst. Cite the tariff order or SOP section for every rule. Use Indian number formatting (lakh/crore) and the division names from division_master.xlsx.",
    updatedAt: hoursAgo(2),
    starred: true,
    scope: "mine",
    members: [u("u1"), u("u2"), u("u3"), u("u7"), u("u4")],
    roles: { u1: "owner", u2: "editor", u3: "editor", u7: "chatter", u4: "chatter" },
    cap: 38,
    files: [
      file("f_spot_1", "Tariff Order 2026-27.pdf", "PDF", "4.2 MB", "Priya Sen", "Nov 18"),
      file("f_spot_2", "Meter Reading SOP v3.pdf", "PDF", "1.1 MB", "Priya Sen", "Nov 18"),
      file("f_spot_3", "division_master.xlsx", "XLS", "38 KB", "Ananya Ghosh", "Nov 20"),
      file("f_spot_4", "Spot billing RFP - technical spec.docx", "DOC", "640 KB", "Arjun Kumar", "Oct 30"),
      file("f_spot_5", "Vendor folder (SharePoint, synced)", "SP", "17 files", "Arjun Kumar", "Synced 1h ago"),
      file("f_spot_6", "Field trial survey responses.csv", "CSV", "210 KB", "Sourav Das", "Dec 1"),
    ],
    activity: [
      act("u1", "published the DGM summary artifact", 2),
      act("u2", "synced the vendor folder from SharePoint", 1),
      act("u7", "added division_master.xlsx", 72),
      act("u3", "updated the project instructions", 96),
    ],
    chatList: [
      chat("c_spot_1", "p_spot", "Minutes - billing review, 11 Dec", "Minutes with decisions, action table and Word file", 6),
      chat("c_spot_2", "p_spot", "Compare the three handheld bids", "Clarifying question, then scores and ranking", 8),
      chat("c_spot_3", "p_spot", "Zero-consumption accounts by division", "Drafted DGM summary from Billing DB and SOP", 2),
      chat("c_spot_4", "p_spot", "Meter-reading exceptions - Nov", "Exception codes E04 and E11 rose sharply", 5),
      chat("c_spot_5", "p_spot", "Compare OCR accuracy by month", "Dashboard of reading accuracy, Jun to Nov", 200),
    ],
  }),
  build({
    id: "p_reg",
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
      file("f_reg_1", "ARR Petition FY27 draft.docx", "DOC", "2.3 MB", "Imran Sheikh", "Dec 9"),
      file("f_reg_2", "Commission order - Nov 2026.pdf", "PDF", "880 KB", "Neha Bose", "Nov 28"),
      file("f_reg_3", "Supply Code 2025 (consolidated).pdf", "PDF", "3.6 MB", "Neha Bose", "Sep 2"),
    ],
    activity: [act("u6", "uploaded the ARR petition draft", 30), act("u5", "added the Nov 2026 commission order", 400)],
    chatList: [chat("c_reg_1", "p_reg", "Circular: revised reading cycles", "Formal circular drafted from the supply code", 26)],
  }),
  build({
    id: "p_field",
    name: "Field Ops Knowledge",
    color: "ok",
    desc: "Safety SOPs, crew rosters and feeder maintenance notes.",
    instr: "Keep answers short and practical for field crews. Mention the SOP number.",
    updatedAt: daysAgo(3),
    starred: false,
    scope: "mine",
    members: [u("u1"), u("u4"), u("u10")],
    roles: { u1: "owner", u4: "editor", u10: "chatter" },
    cap: 22,
    files: [file("f_field_1", "Safety Manual 2023.pdf", "PDF", "5.8 MB", "Tapas Dutta", "Oct 2")],
    activity: [act("u4", "uploaded the safety manual", 300)],
    chatList: [],
  }),
  build({
    id: "p_vendor",
    name: "Vendor Management",
    color: "warn",
    desc: "SLA terms, scorecards and escalation history for handheld-device vendors.",
    instr: "Summarise obligations and penalties in a table. Always name the clause.",
    updatedAt: daysAgo(5),
    starred: false,
    scope: "mine",
    members: [u("u1"), u("u2"), u("u8")],
    roles: { u1: "owner", u2: "editor", u8: "chatter" },
    cap: 18,
    files: [
      file("f_vendor_1", "HHD_Vendor_SLA_2026.pdf", "PDF", "1.9 MB", "Arjun Kumar", "Dec 4"),
      file("f_vendor_2", "Vendor scorecard Q3.xlsx", "XLS", "64 KB", "Vikram Rao", "Oct 8"),
    ],
    activity: [act("u2", "uploaded the vendor SLA", 120)],
    chatList: [chat("c_vendor_1", "p_vendor", "Vendor SLA - key terms", "Penalty clauses and uptime commitments", 120)],
  }),
  build({
    id: "p_revenue",
    name: "Revenue Assurance",
    color: "err",
    desc: "Arrears, collection efficiency and leakage analysis.",
    instr: "Prefer SQL against the billing schema. Show query, result table and a one-line takeaway.",
    updatedAt: daysAgo(8),
    starred: true,
    scope: "mine",
    members: [u("u1"), u("u3"), u("u8")],
    roles: { u1: "owner", u3: "editor", u8: "chatter" },
    cap: 12,
    files: [file("f_rev_1", "billing_schema.sql", "SQL", "22 KB", "Rina Mondal", "Nov 30")],
    activity: [act("u3", "added billing_schema.sql", 220)],
    chatList: [chat("c_rev_1", "p_revenue", "Arrears ageing by division", "SQL and a ranked table", 190)],
  }),
  build({
    id: "p_feeder_q",
    name: "Urban Feeder Quality",
    color: "sec",
    desc: "Complaint trends and reliability indices for urban feeders.",
    instr: "Use SAIFI/SAIDI terms exactly. Give ward names as in the feeder register.",
    updatedAt: hoursAgo(20),
    starred: false,
    scope: "mine",
    members: [u("u1"), u("u4")],
    roles: { u1: "owner", u4: "editor" },
    cap: 30,
    files: [file("f_feeder_1", "Feeder register.xlsx", "XLS", "120 KB", "Sourav Das", "Dec 2")],
    activity: [act("u4", "added the feeder register", 140)],
    chatList: [
      chat("c_feeder", "p_feeder_q", "Urban feeder complaints - Ward 12", "Top issues last 7 days.", 20),
      chat("c_meter", "p_feeder_q", "Smart meter field report - Sept", "Quality check on install batch.", 22),
    ],
  }),
  build({
    id: "p_tariff",
    name: "Tariff Advisory 2026",
    color: "pri",
    desc: "Redrafts and consumer advisories after the 2026-27 tariff order.",
    instr: "Plain language, no jargon. Quote the tariff schedule line.",
    updatedAt: daysAgo(2),
    starred: false,
    scope: "mine",
    members: [u("u1"), u("u6")],
    roles: { u1: "owner", u6: "editor" },
    cap: 41,
    files: [file("f_tariff_1", "Tariff Order 2026-27.pdf", "PDF", "4.2 MB", "Priya Sen", "Nov 18")],
    activity: [act("u6", "redrafted the advisory", 50)],
    chatList: [chat("c_tariff", "p_tariff", "Tariff advisory 2026-Q1", "Redraft after regulator feedback.", 50)],
  }),
  build({
    id: "p_pmo",
    name: "Smart Meter Programme (PMO)",
    color: "sec",
    desc: "Shared by Arjun Kumar - programme documents",
    instr: "",
    updatedAt: daysAgo(6),
    starred: false,
    scope: "shared",
    members: [u("u2"), u("u1"), u("u6"), u("u8")],
    roles: { u2: "owner", u1: "chatter", u6: "editor", u8: "chatter" },
    cap: 55,
    files: [file("f_pmo_1", "Rollout plan Q1.pptx", "DOC", "3.1 MB", "Arjun Kumar", "Dec 10")],
    activity: [act("u2", "shared the project with you", 144)],
    chatList: [chat("c_pmo_1", "p_pmo", "Smart-meter rollout: practices review", "Report drafted from the PMO tracker", 150)],
  }),
  build({
    id: "p_old",
    name: "Winter Outage Review 2025",
    color: "warn",
    desc: "Closed review of last winter's feeder outages.",
    instr: "",
    updatedAt: daysAgo(120),
    starred: false,
    scope: "archived",
    members: [u("u1"), u("u4")],
    roles: { u1: "owner", u4: "editor" },
    cap: 8,
    files: [],
    activity: [act("u1", "archived the project", 2800)],
    chatList: [],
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
