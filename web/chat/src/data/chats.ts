import type { ChatSummary } from "services/api/types";
import { daysAgo, hoursAgo } from "lib/time";

// In-memory chat store for the mock API. Mutated by the chat-list handlers so that star, rename,
// move, archive, restore and delete survive navigation within a session (never persisted to
// browser storage, I-3).
type Seed = [
  id: string,
  title: string,
  preview: string,
  projectId: string | null,
  at: string,
  starred: boolean,
  idleDays: number,
];

const bucket = (iso: string): ChatSummary["when"] => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days <= 6) return "thisWeek";
  return "older";
};

const seeds: Seed[] = [
  ["c_feeder", "Urban feeder complaints — Ward 12", "Top issues last 7 days.", "p_feeder_q", hoursAgo(2), false, 0],
  ["c_meter", "Meter-reading exceptions · Nov", "Exception codes E04 and E11 rose sharply", "p_feeder_q", hoursAgo(5), true, 0],
  ["c_tariff", "Tariff revision circular draft", "Circular COM/2026/118 drafted in formal style", "p_tariff", daysAgo(1), true, 1],
  ["c_sla", "Summarise vendor SLA contract", "Uptime 99.5%, penalty capped at 10%", null, daysAgo(1), false, 1],
  ["c_arrears", "SQL for arrears ageing report", "Query with partial-payment netting", null, daysAgo(2), false, 2],
  ["c_training", "Field staff training FAQ", "“Sync failed” steps for meter readers", "p_fieldops", daysAgo(3), false, 3],
  ["c_ocr", "Compare OCR accuracy by month", "Dashboard: 93.1% to 96.4%", "p_feeder_q", daysAgo(3), false, 3],
  ["c_pilot", "Research: smart-meter pilot learnings", "Report from 23 internal sources", null, daysAgo(4), false, 4],
  ["c_board", "Board note: smart-meter rollout", "Two-page note for the board meeting", "p_tariff", daysAgo(8), false, 8],
  ["c_bengali", "Translate notice to Bengali", "Bilingual consumer notice", null, daysAgo(8), false, 8],
  ["c_printer", "Handheld printer failure log analysis", "Faults grouped by model and firmware", "p_feeder_q", daysAgo(10), false, 10],
  ["c_flow", "Spot billing process flow", "Diagram of reading-to-delivery steps", "p_feeder_q", daysAgo(11), false, 11],
  ["c_arrears_drive", "Arrears recovery drive — September", "Shortlist of 2,400 consumers for the recovery camp", null, daysAgo(88), false, 88],
  ["c_cea", "CEA metering regulation changes", "What the 2026 amendment changes for prepaid meters", null, daysAgo(85), false, 85],
];

const mk = (s: Seed): ChatSummary => ({
  id: s[0],
  title: s[1],
  previewText: s[2],
  projectId: s[3],
  updatedAt: s[4],
  starred: s[5],
  when: bucket(s[4]),
  idleDays: s[6],
});

export const chatStore: { active: ChatSummary[]; archived: ChatSummary[] } = {
  active: seeds.map(mk),
  archived: [
    ["z1", "Monsoon outage SMS — Division C", "Bengali and Hindi SMS for planned shutdowns", null, 91, 0],
    ["z2", "Q1 collection efficiency review", "Monthly trend vs 98% target with notes for DGM", "p_feeder_q", 94, 0],
    ["z3", "Leave encashment at retirement", "Earned leave encashment limit and form", null, 97, 0],
    ["z4", "Spot billing handset tender — pre-bid queries", "Answers to 14 pre-bid queries from vendors", "p_feeder_q", 101, 0],
    ["m1", "Holiday list 2027 questions", "Restricted holidays and how to apply", null, 22, 14],
    ["m2", "Test chat — trying the Vision model", "Read three meter photos", null, 30, 25],
  ].map(([id, title, preview, projectId, idle, byHand]) => {
    const last = daysAgo(idle as number);
    const at = (byHand as number) > 0 ? daysAgo(byHand as number) : new Date(new Date(last).getTime() + 90 * 86_400_000).toISOString();
    return {
      id: id as string,
      title: title as string,
      previewText: preview as string,
      projectId: projectId as string | null,
      starred: false,
      when: "older" as const,
      updatedAt: last,
      idleDays: idle as number,
      archived: { at, autoAt: at, auto: (byHand as number) === 0 },
    };
  }),
};

export const mockChats = chatStore.active;
export const mockArchivedChats = chatStore.archived;
export const chats = chatStore.active;
