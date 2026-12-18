// Bundles the Iconify icons the app uses, so nothing is fetched from api.iconify.design at runtime
// (ADR 0002: nothing phones home; the app also has to work on an air-gapped network).
//
//   node scripts/icons.mjs          regenerate src/icons/bundle.json
//   node scripts/icons.mjs --check  fail if a used icon is missing from the bundle (run by `build`)
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getIcons } from "@iconify/utils";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const out = join(src, "icons", "bundle.json");
const SETS = {
  "material-symbols": () => JSON.parse(readFileSync(join(root, "node_modules/@iconify-json/material-symbols/icons.json"), "utf8")),
  logos: () => JSON.parse(readFileSync(join(root, "node_modules/@iconify-json/logos/icons.json"), "utf8")),
};
const NAME = new RegExp(String.raw`(?<![\w-])(` + Object.keys(SETS).join("|") + String.raw`):([a-z0-9]+(?:-[a-z0-9]+)*)`, "g");

const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|json)$/.test(f) && p !== out ? [p] : [];
  });

const used = {};
for (const f of files(src)) {
  for (const m of readFileSync(f, "utf8").matchAll(NAME)) (used[m[1]] ??= new Set()).add(m[2]);
}

if (process.argv.includes("--check")) {
  const bundle = JSON.parse(readFileSync(out, "utf8"));
  const missing = [];
  for (const [prefix, names] of Object.entries(used)) {
    const set = bundle.find((b) => b.prefix === prefix);
    for (const n of names) if (!set || !(n in set.icons) && !(n in (set.aliases ?? {}))) missing.push(`${prefix}:${n}`);
  }
  if (missing.length > 0) {
    console.error(`Icons used but not bundled (run \`node scripts/icons.mjs\`):\n  ${missing.join("\n  ")}`);
    process.exit(1);
  }
  process.exit(0);
}

const bundle = [];
const unknown = [];
for (const [prefix, names] of Object.entries(used)) {
  const set = SETS[prefix]();
  const sub = getIcons(set, [...names].sort(), true);
  for (const n of names) if (!(n in (sub?.icons ?? {})) && !(n in (sub?.aliases ?? {}))) unknown.push(`${prefix}:${n}`);
  if (sub) bundle.push(sub);
}
if (unknown.length > 0) {
  console.error(`Not in the icon set (typo?):\n  ${unknown.join("\n  ")}`);
  process.exit(1);
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(bundle) + "\n");
console.log(`Bundled ${bundle.map((b) => `${String(Object.keys(b.icons).length)} ${b.prefix}`).join(", ")} icons into src/icons/bundle.json`);
