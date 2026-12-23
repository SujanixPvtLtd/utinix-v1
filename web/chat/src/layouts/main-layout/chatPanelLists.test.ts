import { describe, expect, it } from "vitest";
import type { ChatSummary } from "services/api/types";
import { RECENTS_LIMIT, chatsTopLinks, panelChats } from "./chatPanelLists";

// The shape GET /api/v1/chats returns (api/chats.py summary_json).
const chat = (id: string, minutesAgo: number, starred = false): ChatSummary => ({
  id,
  title: `Chat ${id}`,
  starred,
  projectId: null,
  when: "today",
  updatedAt: new Date(Date.UTC(2026, 11, 23, 12, 0) - minutesAgo * 60_000).toISOString(),
});

describe("panelChats", () => {
  it("lists Recents newest first, whatever order the server sends", () => {
    const { recents } = panelChats([chat("a", 30), chat("b", 5), chat("c", 90)]);
    expect(recents.map((c) => c.id)).toEqual(["b", "a", "c"]);
  });

  it("puts a starred chat under Starred only, and Starred is empty when nothing is starred", () => {
    expect(panelChats([chat("a", 1), chat("b", 2)]).starred).toEqual([]);
    const { starred, recents } = panelChats([chat("a", 1), chat("b", 2, true)]);
    expect(starred.map((c) => c.id)).toEqual(["b"]);
    expect(recents.map((c) => c.id)).toEqual(["a"]);
  });

  it("caps Recents and keeps a just-created chat at the top", () => {
    const many = Array.from({ length: 30 }, (_, i) => chat(`old${String(i)}`, 60 + i));
    const { recents } = panelChats([...many, chat("new", 0)]);
    expect(recents).toHaveLength(RECENTS_LIMIT);
    expect(recents[0]?.id).toBe("new");
  });
});

describe("chatsTopLinks", () => {
  it("links only to pages the real build serves", () => {
    expect(chatsTopLinks(false, {}).map((l) => l.label)).toEqual(["All chats", "Archived"]);
  });

  it("keeps the mock build's extra sections", () => {
    expect(chatsTopLinks(true, {}).map((l) => l.label)).toEqual(["All chats", "Use-case demos", "Archived", "Projects", "Artifacts"]);
  });

  it("shows the counts it is given", () => {
    const links = chatsTopLinks(false, { active: 4, archived: 0 });
    expect(links.map((l) => l.count)).toEqual([4, 0]);
  });
});
