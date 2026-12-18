import type { ChatSummary } from "services/api/types";
import { activeSeeds, archivedSeeds, type ActiveSeed } from "data/chatSeeds";
import { daysAgo } from "lib/time";

// In-memory chat store for the mock API. Mutated by the chat-list handlers so that star, rename,
// move, archive, restore and delete survive navigation within a session (never persisted to
// browser storage, I-3).
const WHEN: ChatSummary["when"][] = ["today", "yesterday", "thisWeek", "older"];

const mk = (s: ActiveSeed): ChatSummary => ({
  id: s[0],
  title: s[1],
  previewText: s[2],
  projectId: s[3],
  updatedAt: s[4],
  starred: s[5],
  when: WHEN[s[7]] ?? "older",
  idleDays: s[6],
  ...(s[8] !== null ? { assistantId: s[8] } : {}),
});

export const chatStore: { active: ChatSummary[]; archived: ChatSummary[] } = {
  active: activeSeeds.map(mk),
  archived: archivedSeeds.map(([id, title, preview, projectId, idle, byHand, messageCount, assistantId]) => {
    const last = daysAgo(idle);
    const at = byHand > 0 ? daysAgo(byHand) : new Date(new Date(last).getTime() + 90 * 86_400_000).toISOString();
    return {
      id,
      title,
      previewText: preview,
      projectId,
      starred: false,
      when: "older" as const,
      updatedAt: last,
      idleDays: idle,
      messageCount,
      ...(assistantId !== null ? { assistantId } : {}),
      archived: { at, autoAt: at, auto: byHand === 0 },
    };
  }),
};

export const mockChats = chatStore.active;
export const mockArchivedChats = chatStore.archived;
export const chats = chatStore.active;
