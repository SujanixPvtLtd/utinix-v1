import type { Artifact, ArtifactType, ArtifactVersion, Comment, UserRef } from "services/api/types";
import type { ArtifactPreviewBlock } from "services/api/artifacts";
import { daysAgo, hoursAgo } from "lib/time";
import { userById } from "data/users";

/** Fixed calendar date (shown as "Dec 9"; the year is not displayed). */
const on = (month: number, day: number): string => new Date(Date.UTC(2026, month - 1, day, 6, 30)).toISOString();

export interface MockArtifact extends Artifact {
  /** Search alias for `title`. */
  name: string;
  /** Lower-case type slug (route segment). */
  kind: string;
  owner: string;
  projectName?: string;
  chatTitle?: string;
  preview: ArtifactPreviewBlock[];
  versionList: ArtifactVersion[];
  comments: Comment[];
  sharedWith: UserRef[];
  published: boolean;
  chatId: string;
}

const u = (id: string): UserRef => {
  const found = userById(id);
  if (found === undefined) throw new Error(`mock user ${id} missing`);
  return found;
};

const versions = (n: number, notes: string[]): ArtifactVersion[] =>
  Array.from({ length: n }, (_, i) => {
    const v = n - i;
    return {
      version: v,
      at: v === n ? hoursAgo(2) : daysAgo(n - v),
      by: u("u1"),
      note: notes[v - 1] ?? "Edited",
    };
  });

interface Seed {
  id: string;
  type: ArtifactType;
  title: string;
  chatId: string;
  chatTitle: string;
  projectId: string;
  projectName: string;
  updatedAt: string;
  visibility: string;
  versions: number;
  notes: string[];
  lang?: string;
  interactive?: boolean;
  code: string;
  preview: ArtifactPreviewBlock[];
  comments?: Comment[];
  sharedWith?: UserRef[];
}

const make = (s: Seed): MockArtifact => ({
  id: s.id,
  type: s.type,
  title: s.title,
  name: s.title,
  kind: s.type.toLowerCase(),
  owner: "Priya Sen",
  updatedAt: s.updatedAt,
  by: u("u1"),
  projectId: s.projectId,
  projectName: s.projectName,
  chatId: s.chatId,
  chatTitle: s.chatTitle,
  visibility: s.visibility,
  versions: s.versions,
  ...(s.interactive === true && { interactive: true }),
  ...(s.lang !== undefined && { lang: s.lang }),
  code: s.code,
  preview: s.preview,
  versionList: versions(s.versions, s.notes),
  comments: s.comments ?? [],
  sharedWith: s.sharedWith ?? [],
  published: s.visibility.startsWith("Published"),
});

const divisionBars = [
  { label: "Division A", value: 52, display: "1,126" },
  { label: "Division B", value: 100, display: "2,140", highlight: true },
  { label: "Division C", value: 42, display: "904" },
  { label: "Division D", value: 30, display: "642" },
];

export const mockArtifacts: MockArtifact[] = [
  make({
    id: "a1",
    type: "Document",
    title: "DGM summary - Zero consumption, Nov",
    chatId: "c_spot_3",
    chatTitle: "Zero-consumption accounts by division",
    projectId: "p_spot",
    projectName: "Spot Billing Rollout",
    updatedAt: hoursAgo(2),
    visibility: "Only me",
    versions: 2,
    notes: ["First draft", "Fixed Division B count; added recommended actions"],
    code: "# Zero-consumption accounts, November 2026\n\nTo: DGM (Commercial)\nFrom: Priya Sen\n\n## Summary\nNovember recorded **4,812** zero-consumption accounts, up 11% on October...\n\n## Recommended actions\n1. Field visit for 1,368 accounts with three consecutive zero reads.\n2. Re-capture images in Division B.\n3. Hold provisional billing until verification closes.",
    preview: [
      { type: "eyebrow", text: "Billing Operations - Internal" },
      { type: "title", text: "Zero-consumption accounts, November 2026" },
      { type: "meta", text: "To: DGM (Commercial) - From: Priya Sen" },
      { type: "heading", text: "Summary" },
      { type: "paragraph", text: "November recorded 4,812 zero-consumption accounts, up 11% on October. Division B accounts for 44% of them, and three in four Division B cases carry low OCR confidence - a reading-quality issue is more likely than vacancy." },
      { type: "heading", text: "Accounts by division" },
      { type: "bars", items: divisionBars },
      { type: "heading", text: "Recommended actions" },
      { type: "list", ordered: true, items: [
        "Field visit for 1,368 accounts with three consecutive zero reads.",
        "Re-capture images in Division B; check reader handsets on routes B-07 to B-12.",
        "Hold provisional billing for flagged accounts until verification closes (target: Dec 24).",
      ] },
    ],
    comments: [
      { id: "cm1", by: u("u7"), at: hoursAgo(1), body: "Can we add the Division B route list as an annexure?" },
    ],
  }),
  make({
    id: "a2",
    type: "Dashboard",
    title: "OCR accuracy by month",
    chatId: "c_spot_5",
    chatTitle: "Compare OCR accuracy by month",
    projectId: "p_spot",
    projectName: "Spot Billing Rollout",
    updatedAt: on(12, 9),
    visibility: "Billing Operations",
    versions: 3,
    notes: ["First draft", "Added manual-review share", "Colour for latest month"],
    lang: "SQL",
    code: "SELECT date_trunc('month', read_at) AS month,\n       round(100.0 * avg((corrected = false)::int), 1) AS accuracy_pct\nFROM ocr.results\nWHERE read_at >= '2026-06-01'\nGROUP BY 1 ORDER BY 1;",
    preview: [
      { type: "eyebrow", text: "Live - Billing DB + OCR service" },
      { type: "title", text: "OCR reading accuracy, Jun-Nov 2026" },
      { type: "kpis", items: [
        { label: "Reads processed (Nov)", value: "24.8 lakh" },
        { label: "Auto-accepted", value: "91.2%" },
        { label: "Sent to manual review", value: "8.8%" },
      ] },
      { type: "heading", text: "Accuracy by month" },
      { type: "columns", items: [
        { label: "Jun", value: 93.1, display: "93.1%" },
        { label: "Jul", value: 93.8, display: "93.8%" },
        { label: "Aug", value: 94.6, display: "94.6%" },
        { label: "Sep", value: 95.2, display: "95.2%" },
        { label: "Oct", value: 95.9, display: "95.9%" },
        { label: "Nov", value: 96.4, display: "96.4%", highlight: true },
      ] },
      { type: "paragraph", text: "Accuracy = readings accepted without correction divided by readings processed. Source: billing_db.monthly_reads joined to ocr.results." },
    ],
  }),
  make({
    id: "a3",
    type: "Code",
    title: "Arrears ageing query",
    chatId: "c_rev_1",
    chatTitle: "Arrears ageing by division",
    projectId: "p_revenue",
    projectName: "Revenue Assurance",
    updatedAt: on(12, 8),
    visibility: "Only me",
    versions: 1,
    notes: ["First draft"],
    lang: "SQL",
    code: "-- Arrears ageing by division (amounts in ₹)\nWITH dues AS (\n  SELECT c.division,\n         b.consumer_no,\n         b.amount_due - coalesce(p.paid, 0) AS outstanding,\n         current_date - b.due_date AS days_due\n  FROM billing.bills b\n  JOIN billing.consumers c USING (consumer_no)\n  LEFT JOIN (\n    SELECT bill_id, sum(amount) AS paid\n    FROM billing.payments GROUP BY bill_id\n  ) p ON p.bill_id = b.bill_id\n  WHERE b.amount_due > coalesce(p.paid, 0)\n)\nSELECT division,\n  sum(outstanding) FILTER (WHERE days_due <= 30)              AS \"0-30\",\n  sum(outstanding) FILTER (WHERE days_due BETWEEN 31 AND 90)  AS \"31-90\",\n  sum(outstanding) FILTER (WHERE days_due BETWEEN 91 AND 180) AS \"91-180\",\n  sum(outstanding) FILTER (WHERE days_due > 180)              AS \"180+\"\nFROM dues\nGROUP BY division\nORDER BY division;",
    preview: [],
  }),
  make({
    id: "a4",
    type: "Diagram",
    title: "Spot billing process flow",
    chatId: "c_spot_2",
    chatTitle: "Spot billing process walkthrough",
    projectId: "p_spot",
    projectName: "Spot Billing Rollout",
    updatedAt: on(12, 5),
    visibility: "Shared with 6",
    versions: 2,
    notes: ["First draft", "Added exception branches"],
    code: "flowchart LR\n  A[Meter reader visits] --> B[Capture photo] --> C[OCR reads value]\n  C --> D{Validate vs history}\n  D -->|ok| E[Generate bill] --> F[Print and hand over]\n  D -->|deviation| X[Exception queue]",
    preview: [
      { type: "eyebrow", text: "Process" },
      { type: "title", text: "Spot billing - reading to delivery" },
      { type: "flow", highlight: 3, steps: [
        "Meter reader visits",
        "Capture meter photo",
        "OCR reads value",
        "Validate vs history",
        "Generate bill",
        "Print and hand over",
      ] },
      { type: "paragraph", text: "If confidence is below 0.80, the reader re-captures the photo; a second failure routes to manual review in the back office." },
      { type: "paragraph", text: "If the reading deviates by more than 40%, the bill is held and an exception is raised for supervisor approval within 24 hours." },
    ],
    sharedWith: [u("u2"), u("u3"), u("u4"), u("u7"), u("u8"), u("u9")],
  }),
  make({
    id: "a5",
    type: "Document",
    title: "Circular: revised reading cycles",
    chatId: "c_reg_1",
    chatTitle: "Circular: revised reading cycles",
    projectId: "p_reg",
    projectName: "Regulatory Filings",
    updatedAt: on(12, 3),
    visibility: "Published to org",
    versions: 4,
    notes: ["First draft", "Formal tone", "Added self-reading fallback", "Signed off"],
    code: "# Circular No. COM/2026/118\n## Revision of meter-reading cycles\n\nWith effect from 1 January 2027, meter reading for all LT domestic and commercial consumers will follow a fixed 30-day cycle...",
    preview: [
      { type: "eyebrow", text: "Circular No. COM/2026/118" },
      { type: "title", text: "Revision of meter-reading cycles" },
      { type: "meta", text: "Date: 3 December 2026 - Issued by: Commercial Department" },
      { type: "paragraph", text: "With effect from 1 January 2027, meter reading for all LT domestic and commercial consumers will follow a fixed 30-day cycle aligned to the billing route schedule." },
      { type: "paragraph", text: "Consumers will receive an SMS one day before the scheduled visit. Where the premises is locked, a self-reading link will be sent and must be used within 48 hours." },
      { type: "heading", text: "Action required by field offices" },
      { type: "list", ordered: true, items: [
        "Update route calendars in the handheld application by 20 December 2026.",
        "Brief meter readers on the self-reading fallback.",
        "Report exceptions to the Billing Operations cell weekly.",
      ] },
      { type: "paragraph", text: "Chief General Manager (Commercial)" },
    ],
  }),
  make({
    id: "a6",
    type: "App",
    title: "Collection-efficiency calculator",
    chatId: "c_rev_1",
    chatTitle: "Arrears ageing by division",
    projectId: "p_revenue",
    projectName: "Revenue Assurance",
    updatedAt: on(11, 28),
    visibility: "Revenue & Collections",
    versions: 2,
    notes: ["First draft", "Added target field"],
    interactive: true,
    lang: "HTML",
    code: "<!-- Collection efficiency calculator -->\n<input id=\"billed\" type=\"number\">\n<input id=\"collected\" type=\"number\">\n<input id=\"arrears\" type=\"number\">\n<script>\n  const eff = (collected + arrears) / billed * 100;\n</script>",
    preview: [
      { type: "eyebrow", text: "Interactive" },
      { type: "title", text: "Collection-efficiency calculator" },
      { type: "calculator" },
    ],
  }),
  make({
    id: "a7",
    type: "Report",
    title: "Smart-meter rollout: practices review",
    chatId: "c_pmo_1",
    chatTitle: "Smart-meter rollout: practices review",
    projectId: "p_pmo",
    projectName: "Smart Meter Programme (PMO)",
    updatedAt: on(12, 10),
    visibility: "Only me",
    versions: 1,
    notes: ["First draft"],
    code: "# Smart-meter rollout: what worked in our pilots\n\n## Key findings\n1. Communication failures drove most complaints...",
    preview: [
      { type: "eyebrow", text: "Research report - 23 internal sources" },
      { type: "title", text: "Smart-meter rollout: what worked in our pilots" },
      { type: "meta", text: "Prepared for the Smart Meter PMO - 10 December 2026" },
      { type: "heading", text: "Key findings" },
      { type: "list", ordered: true, items: [
        "Communication failures drove most complaints. 61% of pilot complaints concerned bills during the switch-over month, not meter faults.",
        "Prepaid adoption follows app onboarding. Feeders where staff helped install the app saw 2.3x higher prepaid uptake.",
        "Installer quality varied by vendor. Rework rates ranged from 3% to 14%.",
      ] },
      { type: "heading", text: "Recommendations" },
      { type: "list", ordered: true, items: [
        "Send a switch-over bill explainer by SMS and in Bengali.",
        "Add an app-onboarding step to the installation checklist.",
        "Tie vendor payments to first-time-right installation.",
      ] },
      { type: "heading", text: "Sources" },
      { type: "paragraph", text: "PMO weekly reports (12), complaint logs from the CRM (4), vendor MIS (5), field survey (2)." },
    ],
  }),
  make({
    id: "a8",
    type: "Document",
    title: "Vendor SLA - key terms",
    chatId: "c_vendor_1",
    chatTitle: "Vendor SLA - key terms",
    projectId: "p_vendor",
    projectName: "Vendor Management",
    updatedAt: on(12, 5),
    visibility: "Only me",
    versions: 1,
    notes: ["First draft"],
    code: "# Handheld device vendor - SLA 2026\n\n| Term | Clause | Detail |\n|---|---|---|\n| Uptime | 4.1 | 99.5% monthly |\n| P1 response | 5.2 | 4 hours, 24x7 |",
    preview: [
      { type: "eyebrow", text: "Contract summary" },
      { type: "title", text: "Handheld device vendor - SLA 2026" },
      { type: "table", head: ["Term", "Clause", "Detail"], rows: [
        ["Uptime", "4.1", "99.5% monthly, measured at the sync server"],
        ["P1 response", "5.2", "4 hours, 24x7"],
        ["Penalty", "7.3", "0.5% of monthly fee per hour of breach, capped at 10%"],
        ["Term", "2.1", "3 years, extendable by 2"],
        ["Exit", "12.4", "90 days' notice; data handover in CSV within 30 days"],
      ] },
    ],
  }),
];

export const artifactSummaries = mockArtifacts;
export const artifactById = (id: string): MockArtifact | undefined =>
  mockArtifacts.find((a) => a.id === id);

export const filterArtifacts = (
  type: string | null,
  scope: string | null,
  q: string | null,
): MockArtifact[] => {
  const needle = (q ?? "").trim().toLowerCase();
  return mockArtifacts.filter((a) => {
    if (type !== null && type !== "" && a.type.toLowerCase() !== type.toLowerCase()) return false;
    if (scope === "shared" && a.visibility === "Only me") return false;
    if (scope === "published" && !a.published) return false;
    return needle === "" || a.title.toLowerCase().includes(needle);
  });
};

/** What list endpoints return: no preview/comments payload. */
export const toArtifactListItem = (a: MockArtifact): Artifact & { published: boolean; codePreview?: string } => ({
  id: a.id,
  type: a.type,
  title: a.title,
  ...(a.updatedAt !== undefined && { updatedAt: a.updatedAt }),
  by: a.by ?? u("u1"),
  projectId: a.projectId ?? null,
  visibility: a.visibility ?? "Only me",
  versions: a.versions ?? 1,
  published: a.published,
  ...(a.type === "Code" && { codePreview: (a.code ?? "").split("\n").slice(0, 6).join("\n") }),
});
