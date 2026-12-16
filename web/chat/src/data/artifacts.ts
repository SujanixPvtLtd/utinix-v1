export type ArtifactKind = "doc" | "dashboard" | "formula";

export interface MockArtifact {
  id: string;
  name: string;
  title: string;
  kind: ArtifactKind;
  type: ArtifactKind;
  icon: string;
  owner: string;
  updatedAt: string;
  sharedCount: number;
  publishedAt?: string;
}

const base: Array<Omit<MockArtifact, "title" | "type">> = [
  {
    id: "a_outage_report",
    name: "Outage Weekly Report — Wk 50",
    kind: "doc",
    icon: "material-symbols:description-outline-rounded",
    owner: "You",
    updatedAt: "2026-12-14",
    sharedCount: 3,
    publishedAt: "2026-12-14",
  },
  {
    id: "a_dash",
    name: "Collections Dashboard",
    kind: "dashboard",
    icon: "material-symbols:monitoring-rounded",
    owner: "Priya N",
    updatedAt: "2026-12-13",
    sharedCount: 7,
  },
  {
    id: "a_formula",
    name: "Feeder KPI formula",
    kind: "formula",
    icon: "material-symbols:function-rounded",
    owner: "You",
    updatedAt: "2026-12-11",
    sharedCount: 0,
  },
];

export const mockArtifacts: MockArtifact[] = base.map((a) => ({
  ...a,
  title: a.name,
  type: a.kind,
}));

export const artifactSummaries = mockArtifacts;
export const artifactsDetail: Record<string, MockArtifact> = Object.fromEntries(
  mockArtifacts.map((a) => [a.id, a] as const),
);
export const artifactById = (id: string): MockArtifact | undefined =>
  mockArtifacts.find((a) => a.id === id);
