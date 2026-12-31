import { describe, expect, it } from "vitest";
import { FEEDBACK_REASONS } from "./FeedbackModal";

describe("feedback reasons", () => {
  it("are codes Vault accepts (snake_case), so a thumbs-down with a reason is stored", () => {
    for (const [code] of FEEDBACK_REASONS) expect(code).toMatch(/^[a-z][a-z_]{0,39}$/);
  });
});
