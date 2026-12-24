import { describe, expect, it } from "vitest";
import { previewed, visibleRail, type SitemapItem } from "./sitemap";

const item = (key: SitemapItem["key"]): SitemapItem => ({
  key,
  label: key,
  icon: "x",
  path: `/${key}`,
  group: "pin",
});
const all = (["new", "chats", "projects", "artifacts", "agents"] as const).map(item);
const keys = (items: SitemapItem[]): string[] => items.map((i) => i.key);
const real = (sections: "all" | string[]) => ({
  mock: false,
  sections: sections === "all" ? ("all" as const) : new Set(sections),
});

// DNR-06: out-of-phase sections stay hidden on the real backend unless switched on (ADR 0029).
describe("visibleRail", () => {
  it("shows only chat on the real backend with no flag", () => {
    expect(keys(visibleRail(all, real([])))).toEqual(["new", "chats"]);
  });
  it("adds only the sections the flag names", () => {
    expect(keys(visibleRail(all, real(["artifacts"])))).toEqual(["new", "chats", "artifacts"]);
  });
  it("shows every section with all, and in a mock build", () => {
    expect(keys(visibleRail(all, real("all")))).toEqual(keys(all));
    expect(keys(visibleRail(all, { mock: true, sections: new Set<string>() }))).toEqual(keys(all));
  });
});

describe("previewed", () => {
  it("never opens a gated page that only shares a P0 section, such as /usecases under chats", () => {
    expect(previewed("chats", real(["chats"]))).toBe(false);
    expect(previewed("chats", real("all"))).toBe(true);
  });
});
