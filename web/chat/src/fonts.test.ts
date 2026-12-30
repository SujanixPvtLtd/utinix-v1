import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { INDIC_FALLBACK } from "theme/typography";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("./fonts.ts", import.meta.url), "utf8");
const imports = [...source.matchAll(/^import "([^"]+)";$/gm)].map((m) => m[1] ?? "");
const css = imports.map((spec) => readFileSync(require.resolve(spec), "utf8")).join("\n");

describe("self-hosted fonts (DNR-103, MR-38)", () => {
  it("imports only bundled @fontsource packages", () => {
    expect(imports.length).toBeGreaterThan(0);
    for (const spec of imports) expect(spec).toMatch(/^@fontsource\//);
  });

  it("points every @font-face at a file in the package, never another origin", () => {
    const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1] ?? "");
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(url).toMatch(/^\.\/files\/[\w.-]+\.woff2?$/);
  });

  it("declares Noto Sans and every Indic face the typography names", () => {
    const families = new Set([...css.matchAll(/font-family: '([^']+)'/g)].map((m) => m[1]));
    for (const name of ["Noto Sans", ...INDIC_FALLBACK.split(", ").map((f) => f.replace(/"/g, ""))]) {
      expect(families).toContain(name);
    }
  });
});
