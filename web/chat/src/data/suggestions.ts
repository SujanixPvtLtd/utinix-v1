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

const recentProjects: ProjectSummary[] = mockProjects.slice(0, 3).map((p, i) => ({
  id: p.id,
  name: p.name,
  color: projectColors[i % projectColors.length] ?? "pri",
  updatedAt: p.updatedAt,
  chats: p.chats,
}));

const recentArtifacts: ArtifactSummary[] = mockArtifacts.slice(0, 4).map((a) => ({
  id: a.id,
  type: artifactTypeMap[a.kind] ?? "Document",
  title: a.title,
  updatedAt: a.updatedAt,
}));

export const suggestions: Suggestions = {
  starters: [
    { text: "Pull November zero-consumption accounts by division", icon: "db" },
    { text: "Draft a circular on revised reading cycles", icon: "pencil" },
    { text: "Summarise the vendor SLA I attached", icon: "file" },
    { text: "Explain why this October bill is so high", icon: "bill" },
    { text: "Translate this notice to Bengali", icon: "globe" },
  ],
  recentProjects,
  recentArtifacts,
};
