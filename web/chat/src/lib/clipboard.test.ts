import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText } from "./clipboard";

// The tests run in node (no DOM library): stub just the browser pieces copyText touches.
const fakeDocument = (exec: () => boolean) => {
  const attached: unknown[] = [];
  const area = {
    value: "",
    style: {} as Record<string, string>,
    setAttribute: vi.fn(),
    select: vi.fn(),
    remove: () => attached.splice(attached.indexOf(area), 1),
  };
  return {
    attached,
    area,
    doc: {
      createElement: vi.fn(() => area),
      body: { appendChild: (el: unknown) => attached.push(el) },
      execCommand: vi.fn(exec),
    },
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("copyText", () => {
  it("uses the async clipboard when the page is a secure context", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await expect(copyText("hello")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("hello");
  });

  it("falls back to execCommand on a plain-http LAN address, where navigator.clipboard is undefined", async () => {
    vi.stubGlobal("navigator", {});
    const { doc, area, attached } = fakeDocument(() => true);
    vi.stubGlobal("document", doc);
    await expect(copyText("hello")).resolves.toBe(true);
    expect(area.value).toBe("hello");
    expect(doc.execCommand).toHaveBeenCalledWith("copy");
    expect(attached).toHaveLength(0); // the hidden textarea is removed again
  });

  it("resolves false instead of throwing when nothing can copy", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    const { doc, attached } = fakeDocument(() => {
      throw new Error("unsupported");
    });
    vi.stubGlobal("document", doc);
    await expect(copyText("hello")).resolves.toBe(false);
    expect(attached).toHaveLength(0);
  });
});
