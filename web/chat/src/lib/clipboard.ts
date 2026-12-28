// Copy text to the clipboard. `navigator.clipboard` exists only in secure contexts (HTTPS or
// localhost), so on a plain-http LAN address it is undefined; fall back to a hidden textarea and
// `document.execCommand("copy")`, which still works from a click there. Resolves to whether it copied.
export const copyText = async (text: string): Promise<boolean> => {
  // The DOM types say `clipboard` always exists; outside a secure context it does not.
  const clipboard = (globalThis.navigator as { clipboard?: Clipboard } | undefined)?.clipboard;
  if (clipboard) {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // denied (no user gesture, permissions): try the fallback below
    }
  }
  if (typeof document === "undefined") return false;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only clipboard API outside secure contexts
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
};
