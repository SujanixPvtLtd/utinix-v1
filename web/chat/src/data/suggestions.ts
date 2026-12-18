import type { ArtifactSummary, ProjectSummary, Suggestions } from "services/api/types";
import { mockProjects, toProjectSummary } from "./projects";
import { mockArtifacts } from "./artifacts";

const recentProjects: ProjectSummary[] = mockProjects.slice(0, 3).map(toProjectSummary);

const recentArtifacts: ArtifactSummary[] = mockArtifacts.slice(0, 3).map((a) => ({
  id: a.id,
  type: a.type,
  title: a.title,
  updatedAt: a.updatedAt ?? new Date().toISOString(),
}));

export const suggestions: Suggestions = {
  starters: [
    { text: "Compare collection efficiency by division for November", label: "Analyse data", icon: "bar" },
    { text: "Draft a circular on the revised meter-reading cycle from 1 January", label: "Draft a circular", icon: "file" },
    { text: "Summarise the key points of the attached PDF", label: "Summarise a document", icon: "book" },
    { text: "How many zero-consumption accounts did each division have last month?", label: "Query billing data", icon: "db" },
    { text: "Write SQL to list consumers with arrears over 180 days", label: "Write SQL", icon: "code" },
  ],

  recentProjects,
  recentArtifacts,
};
