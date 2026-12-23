import { describe, expect, it } from "vitest";
import { firstName } from "./firstName";

describe("firstName", () => {
  it("greets with the first word of the /me name", () => {
    expect(firstName({ id: "u1", name: "Priya Sharma" })).toBe("Priya");
    expect(firstName({ id: "u1", name: "  Priya  " })).toBe("Priya");
  });

  it("uses no name when the server fell back to the user id", () => {
    expect(firstName({ id: "6f1c2a9e-0000-4000-8000-000000000001", name: "6f1c2a9e-0000-4000-8000-000000000001" })).toBe("");
  });

  it("uses no name for an email address, an empty name or no user", () => {
    expect(firstName({ id: "u1", name: "priya@example.org" })).toBe("");
    expect(firstName({ id: "u1", name: "" })).toBe("");
    expect(firstName(null)).toBe("");
  });
});
