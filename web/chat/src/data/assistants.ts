import type { IngestionStage } from "../components/sections/assistants/IngestionStageChip";

export interface MockAssistant {
  id: string;
  name: string;
  dept: string;
  owner: string;
  status: "draft" | "preview" | "published";
  description: string;
  knowledgeCount: number;
  toolsCount: number;
  passRate: number;
  leaks: number;
  tests: number;
  stage: IngestionStage;
  updatedAt: string;
}

export const mockAssistants: MockAssistant[] = [
  {
    id: "as_billing",
    name: "Billing rules",
    dept: "Billing Operations",
    owner: "You",
    status: "published",
    description: "Answers billing-rule questions with quoted-source citations.",
    knowledgeCount: 6,
    toolsCount: 2,
    passRate: 92,
    leaks: 0,
    tests: 48,
    stage: "live",
    updatedAt: "2026-12-14",
  },
  {
    id: "as_tariff",
    name: "Tariff advisor",
    dept: "Tariff",
    owner: "Rahim S",
    status: "preview",
    description: "Drafts tariff advisories against the 2026 schedule.",
    knowledgeCount: 4,
    toolsCount: 1,
    passRate: 78,
    leaks: 1,
    tests: 22,
    stage: "indexing",
    updatedAt: "2026-12-12",
  },
  {
    id: "as_outage",
    name: "Outage digest",
    dept: "Field Ops",
    owner: "You",
    status: "draft",
    description: "Weekly rollup of outage incidents with root-cause tags.",
    knowledgeCount: 2,
    toolsCount: 3,
    passRate: 65,
    leaks: 0,
    tests: 10,
    stage: "reading",
    updatedAt: "2026-12-10",
  },
];

export const assistants = mockAssistants;

export interface AssistantDetail extends MockAssistant {
  ver?: number;
  instructions?: string;
  model?: string;
}

export const assistantDetail: AssistantDetail = {
  ...mockAssistants[0]!,
  ver: 1,
  instructions: "Answer with citations; refuse without one.",
  model: "u-think-1",
};

export const assistantById = (id: string): AssistantDetail | undefined => {
  const a = mockAssistants.find((x) => x.id === id);
  return a ? { ...a, ver: 1 } : undefined;
};

export interface AssistantTest {
  id: string;
  prompt: string;
  expected?: string;
  lastResult?: "pass" | "fail";
}

export const assistantTests: AssistantTest[] = [
  { id: "t1", prompt: "What is the LT tariff in July?", expected: "Quote from 2026 schedule", lastResult: "pass" },
  { id: "t2", prompt: "Can we disconnect C-0043-291?", expected: "Refuse — needs approval", lastResult: "pass" },
  { id: "t3", prompt: "Summarize outage rules.", lastResult: "fail" },
];

export interface AssistantDoc {
  id: string;
  name: string;
  kind: "pdf" | "docx" | "md";
  status: "ready" | "processing";
}

export const assistantDocs: AssistantDoc[] = [
  { id: "d1", name: "Billing-Rules-2026.pdf", kind: "pdf", status: "ready" },
  { id: "d2", name: "Tariff-schedule-2026.pdf", kind: "pdf", status: "ready" },
];

export interface AssistantQA {
  id: string;
  question: string;
  answer: string;
}

export const assistantQA: AssistantQA[] = [
  { id: "q1", question: "What tariff slabs apply?", answer: "LT1a, LT1b, HT1 — see schedule." },
];

export interface AssistantHistoryEntry {
  id: string;
  at: string;
  action: string;
  by: string;
}

export const assistantHistory: AssistantHistoryEntry[] = [
  { id: "h1", at: "2026-12-14", action: "Preview published", by: "Priya S" },
  { id: "h2", at: "2026-12-13", action: "Instructions edited", by: "Priya S" },
];
