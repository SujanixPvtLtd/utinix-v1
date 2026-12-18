import { describe, expect, it } from "vitest";
import { filterProjects, projectById } from "data/projects";

describe("project sample data", () => {
  it("serves the five owned projects, one shared project and no archived ones", () => {
    expect(filterProjects("mine", null).map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
    expect(filterProjects("shared", null).map((p) => p.id)).toEqual(["p6"]);
    expect(filterProjects("archived", null)).toEqual([]);
  });

  it("counts chats and files per project", () => {
    const counts = filterProjects("mine", null).map((p) => [p.chats, p.filesCount]);
    expect(counts).toEqual([[8, 6], [2, 3], [1, 2], [3, 2], [3, 1]]);
    expect(projectById("p1")?.members).toHaveLength(5);
  });
});
