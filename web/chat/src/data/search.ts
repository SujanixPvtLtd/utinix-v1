import type { SearchHit } from "services/api/types";
import { chatStore } from "./chats";
import { mockProjects } from "./projects";
import { mockArtifacts } from "./artifacts";
import { mockAssistants } from "./assistants";
import { mockConnectors } from "./connectors";
import { mockKnowledge } from "./knowledge";
import { mockAgents } from "./agents";

export const buildSearchHits = (query: string): SearchHit[] => {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const hits: SearchHit[] = [];
  const match = (s?: string): boolean => (s ?? "").toLowerCase().includes(q);

  [...chatStore.active, ...chatStore.archived].forEach((c) => {
    if (match(c.title) || match(c.previewText))
      hits.push({ id: c.id, type: "chat", title: c.title, snippet: c.previewText ?? "", href: `/chat/${c.id}` });
  });
  mockProjects.forEach((p) => {
    if (match(p.name))
      hits.push({ id: p.id, type: "project", title: p.name, snippet: p.owner, href: `/project/${p.id}` });
  });
  mockArtifacts.forEach((a) => {
    if (match(a.name))
      hits.push({ id: a.id, type: "artifact", title: a.name, snippet: a.kind, href: `/artifact/${a.id}` });
  });
  mockAssistants.forEach((a) => {
    if (match(a.name) || match(a.desc))
      hits.push({ id: a.id, type: "assistant", title: a.name, snippet: a.desc, href: `/assistant/${a.id}` });
  });
  mockConnectors.forEach((c) => {
    if (match(c.name) || match(c.desc))
      hits.push({ id: c.id, type: "connector", title: c.name, snippet: c.desc, href: `/connectors/${c.id}` });
  });
  mockKnowledge.forEach((k) => {
    if (match(k.name))
      hits.push({ id: k.id, type: "knowledge", title: k.name, snippet: `${String(k.count)} documents · ${k.dept}`, href: `/knowledge/${k.id}` });
  });
  mockAgents.forEach((a) => {
    if (match(a.name) || match(a.desc))
      hits.push({ id: a.id, type: "agent", title: a.name, snippet: a.desc, href: `/agent/${a.id}` });
  });

  return hits.slice(0, 20);
};
