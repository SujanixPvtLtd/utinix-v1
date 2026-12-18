import { describe, expect, it } from "vitest";
import { chatStore } from "data/chats";
import { archivesInDays } from "components/sections/home/chatListShared";
import { relativeTime } from "./ListParts";

describe("relativeTime", () => {
  const now = new Date("2026-12-18T12:00:00").getTime();
  it("formats minutes, hours, yesterday and dates like the reference", () => {
    expect(relativeTime(new Date(now - 20 * 60_000).toISOString(), now)).toBe("20 min ago");
    expect(relativeTime(new Date(now - 3 * 3_600_000).toISOString(), now)).toBe("3h ago");
    expect(relativeTime(new Date(now - 30 * 3_600_000).toISOString(), now)).toBe("Yesterday");
    expect(relativeTime("2026-12-09T10:00:00", now)).toBe("Dec 9");
  });
});

describe("chat list fixtures", () => {
  it("has the reference counts", () => {
    expect(chatStore.active).toHaveLength(46);
    expect(chatStore.archived).toHaveLength(21);
    expect(chatStore.active.filter((c) => archivesInDays(c.idleDays) > 0)).toHaveLength(2);
    expect(chatStore.active[0]?.id).toBe("e29");
  });
});
