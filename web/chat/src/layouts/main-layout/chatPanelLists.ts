import type { ChatSummary } from "services/api/types";

export const RECENTS_LIMIT = 14;

const newestFirst = (a: ChatSummary, b: ChatSummary): number =>
  (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0);

// The side panel's Starred and Recents groups from GET /chats (CH-51, SH-05). Newest first
// whatever order the server sends; a starred chat shows only under Starred.
export const panelChats = (items: readonly ChatSummary[]): { starred: ChatSummary[]; recents: ChatSummary[] } => {
  const sorted = [...items].sort(newestFirst);
  return {
    starred: sorted.filter((c) => c.starred === true),
    recents: sorted.filter((c) => c.starred !== true).slice(0, RECENTS_LIMIT),
  };
};

export interface TopLink {
  to: string;
  label: string;
  icon: string;
  count?: number | undefined;
}

// The links above Starred. Use-case demos, Projects and Artifacts have no backend in P0, so they
// exist only in the mock build (DNR-06); the real build links only to pages it serves.
export const chatsTopLinks = (
  mock: boolean,
  counts: { active?: number | undefined; archived?: number | undefined; useCases?: number | undefined },
): TopLink[] => [
  { to: "/chats", label: "All chats", icon: "material-symbols:chat-bubble-outline-rounded", count: counts.active },
  ...(mock ? [{ to: "/usecases", label: "Use-case demos", icon: "material-symbols:layers-outline-rounded", count: counts.useCases }] : []),
  { to: "/chats/archived", label: "Archived", icon: "material-symbols:inventory-2-outline-rounded", count: counts.archived },
  ...(mock
    ? [
        { to: "/projects", label: "Projects", icon: "material-symbols:folder-open-outline-rounded" },
        { to: "/artifacts", label: "Artifacts", icon: "material-symbols:grid-view-outline-rounded" },
      ]
    : []),
];
