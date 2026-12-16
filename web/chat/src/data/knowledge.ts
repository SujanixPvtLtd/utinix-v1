export interface MockKnowledgeDoc {
  id: string;
  name: string;
  type?: string;
  status: "live" | "superseded" | "review" | "held" | "rejected" | "processing";
  pages?: number;
  stage?: string;
  reason?: string;
}

export interface MockKnowledge {
  id: string;
  name: string;
  dept: string;
  sensitivity: "internal" | "restricted";
  count: number;
  owner: string;
  noAccess?: boolean;
  docs: MockKnowledgeDoc[];
  review: MockKnowledgeDoc[];
}

export const mockKnowledge: MockKnowledge[] = [
  { id: "k_billing", name: "Billing rules", dept: "Billing", sensitivity: "internal", count: 24, owner: "You", docs: [], review: [] },
  { id: "k_tariff", name: "Tariff schedules 2026", dept: "Tariff", sensitivity: "restricted", count: 18, owner: "Rahim S", docs: [], review: [] },
  { id: "k_safety", name: "Safety SOPs", dept: "Field Ops", sensitivity: "internal", count: 46, owner: "Priya N", noAccess: true, docs: [], review: [] },
  { id: "k_vendor", name: "Vendor master", dept: "Procurement", sensitivity: "restricted", count: 11, owner: "Ananya K", docs: [], review: [] },
];

export const knowledgeCollections = mockKnowledge;
export const knowledgeById = (id: string): MockKnowledge | undefined =>
  mockKnowledge.find((k) => k.id === id);
