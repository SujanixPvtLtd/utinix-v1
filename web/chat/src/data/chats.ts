export interface MockChat {
  id: string;
  title: string;
  when: string;
  pinned: boolean;
  snippet?: string;
  projectId?: string;
}

export const mockChats: MockChat[] = [
  { id: "c_feeder", title: "Urban feeder complaints — Ward 12", when: "today", pinned: true, snippet: "Top issues last 7 days.", projectId: "p_feeder_q" },
  { id: "c_meter", title: "Smart meter field report — Sept", when: "today", pinned: false, snippet: "Quality check on install batch.", projectId: "p_feeder_q" },
  { id: "c_tariff", title: "Tariff advisory 2026-Q1", when: "yesterday", pinned: false, snippet: "Redraft after regulator feedback.", projectId: "p_tariff" },
  { id: "c_notice", title: "Disconnection notice copy", when: "last week", pinned: false, snippet: "Hindi + Bangla variants." },
  { id: "c_billing", title: "Billing rules digest", when: "last week", pinned: false },
  { id: "c_outage", title: "Outage reconciliation playbook", when: "earlier", pinned: false },
];

export const mockArchivedChats = [
  { id: "c_a1", title: "Old vendor onboarding", when: "2025-10-04" },
  { id: "c_a2", title: "Calibration SOP draft", when: "2025-09-21" },
];

export const chats = mockChats;
