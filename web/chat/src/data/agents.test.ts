import { describe, expect, it } from "vitest";
import { mockAgents, mockRuns, newAgentRecord, agentTemplates } from "data/agents";

describe("agent sample data (matches the product prototype)", () => {
  it("has 5 agents, 8 ready-made templates and 6 runs", () => {
    expect(mockAgents.map((a) => a.id)).toEqual(["ag1", "ag2", "ag3", "ag4", "ag5"]);
    expect(agentTemplates).toHaveLength(8);
    expect(mockRuns.map((r) => r.id)).toEqual(["r1", "r2", "r3", "r4", "r5", "r6"]);
  });

  it("builds a draft agent from the plan steps the user edited", () => {
    const rec = newAgentRecord({
      name: "X",
      dept: "Billing Operations",
      level: 2,
      trigger: "Only when I start it",
      desc: "goal",
      plan: ["a", "b", "c", "d", "e"],
    });
    expect(rec.status).toBe("draft");
    expect(rec.plan.map((p) => [p.title, p.kind])).toEqual([
      ["a", "read"],
      ["b", "read"],
      ["c", "think"],
      ["d", "check"],
      ["e", "write"],
    ]);
  });
});
