import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText } from "./clipboard";

// The tests run in node (no DOM library): stub just the browser pieces copyText touches.
const fakeDocument = (exec: () => boolean, opts: { inDialog?: boolean } = {}) => {
  const events: string[] = [];
  const container = (name: string) => {
    const attached: unknown[] = [];
    return { name, attached, appendChild: (el: unknown) => attached.push(el) };
  };
  const body = container("body");
  const dialog = container("dialog");
  const area = {
    value: "",
    tabIndex: 0,
    style: {} as Record<string, string>,
    setAttribute: vi.fn(),
    focus: vi.fn(() => events.push("area focused")),
    select: vi.fn(),
    remove: () => {
      for (const c of [body, dialog]) if (c.attached.includes(area)) c.attached.splice(c.attached.indexOf(area), 1);
    },
  };
  const button = {
    closest: vi.fn((selector: string) => (opts.inDialog && selector === '[role="dialog"]' ? dialog : null)),
    focus: vi.fn(() => events.push("button focused")),
  };
  const doc = {
    activeElement: button,
    createElement: vi.fn(() => area),
    body,
    execCommand: vi.fn(() => {
      events.push(`copied from ${body.attached.length ? "body" : dialog.attached.length ? "dialog" : "nowhere"}`);
      return exec();
    }),
  };
  return { area, body, button, dialog, doc, events };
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
    const { doc, area, body } = fakeDocument(() => true);
    vi.stubGlobal("document", doc);
    await expect(copyText("hello")).resolves.toBe(true);
    expect(area.value).toBe("hello");
    expect(doc.execCommand).toHaveBeenCalledWith("copy");
    expect(body.attached).toHaveLength(0); // the hidden textarea is removed again
  });

  it("copies from inside the open dialog, so its focus trap cannot pull focus away, then refocuses the button", async () => {
    vi.stubGlobal("navigator", {});
    const { doc, dialog, events } = fakeDocument(() => true, { inDialog: true });
    vi.stubGlobal("document", doc);
    await expect(copyText("https://share/link")).resolves.toBe(true);
    expect(events).toEqual(["area focused", "copied from dialog", "button focused"]);
    expect(dialog.attached).toHaveLength(0);
  });

  it("resolves false instead of throwing when nothing can copy, and still puts focus back", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    const { doc, body, button } = fakeDocument(() => {
      throw new Error("unsupported");
    });
    vi.stubGlobal("document", doc);
    await expect(copyText("hello")).resolves.toBe(false);
    expect(body.attached).toHaveLength(0);
    expect(button.focus).toHaveBeenCalled();
  });
});
