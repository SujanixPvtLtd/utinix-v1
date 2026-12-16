import type {
  ArtifactSummary,
  ArtifactType,
  ProjectColor,
  ProjectSummary,
  Suggestions,
} from "services/api/types";
import { mockProjects } from "./projects";
import { mockArtifacts } from "./artifacts";

const projectColors: ProjectColor[] = ["pri", "sec", "ok", "warn", "err"];
const artifactTypeMap: Record<string, ArtifactType> = {
  doc: "Document",
  dashboard: "Dashboard",
  formula: "Code",
};

const projectDescs = [
  "Specs, field-trial findings and vendor correspondence for the spot billing rollout.",
  "ARR petitions, commission orders and compliance submissions.",
  "Training material and FAQs for meter readers and field staff.",
];

const recentProjects: ProjectSummary[] = mockProjects.slice(0, 3).map((p, i) => ({
  id: p.id,
  name: p.name,
  color: projectColors[i % projectColors.length] ?? "pri",
  desc: projectDescs[i] ?? "",
  updatedAt: p.updatedAt,
  chats: p.chats,
}));

const recentArtifacts: ArtifactSummary[] = mockArtifacts.slice(0, 4).map((a) => ({
  id: a.id,
  type: artifactTypeMap[a.kind] ?? "Document",
  title: a.title,
  updatedAt: a.updatedAt ?? new Date().toISOString(),
}));

export const suggestions: Suggestions = {
  starters: [
    { text: "Compare collection efficiency by division for November", label: "Analyse data", icon: "material-symbols:bar-chart-rounded" },
    { text: "Draft a circular on the revised meter-reading cycle from 1 January", label: "Draft a circular", icon: "material-symbols:edit-document-outline-rounded" },
    { text: "Summarise the key points of the attached PDF", label: "Summarise a document", icon: "material-symbols:menu-book-outline-rounded" },
    { text: "How many zero-consumption accounts did each division have last month?", label: "Query billing data", icon: "material-symbols:database-outline" },
    { text: "Write SQL to list consumers with arrears over 180 days", label: "Write SQL", icon: "material-symbols:code-rounded" },
  ],

  recentProjects,
  recentArtifacts,
};
