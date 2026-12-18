import { describe, expect, it } from "vitest";
import { listAssistantCards, mockAssistants } from "data/assistants";

describe("assistant sample data (matches the product prototype)", () => {
  it("lists 21 ready-made assistants in the prototype order, without private ones", () => {
    const all = listAssistantCards(new URLSearchParams());
    expect(all).toHaveLength(21);
    expect(all.slice(0, 5).map((a) => a.id)).toEqual(["hr", "sop", "reg", "bill", "draft"]);
    expect(all.some((a) => a.status === "private")).toBe(false);
  });

  it("owned by me is 4 assistants with owner stats; made by me is the one private assistant", () => {
    const owned = listAssistantCards(new URLSearchParams("scope=owned"));
    expect(owned.map((a) => a.id)).toEqual(["reg", "bill", "draft", "exc"]);
    expect(owned.every((a) => a.ownedStats !== undefined)).toBe(true);
    expect(listAssistantCards(new URLSearchParams("scope=mine")).map((a) => a.id)).toEqual(["exc"]);
  });

  it("department counts add up to 21", () => {
    const depts = new Set(mockAssistants.filter((a) => a.status !== "private").map((a) => a.dept));
    const total = [...depts].reduce(
      (n, d) => n + listAssistantCards(new URLSearchParams({ dept: d })).length,
      0,
    );
    expect(depts.size).toBe(10);
    expect(total).toBe(21);
  });
});
