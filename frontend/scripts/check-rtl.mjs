// RTL lint: fails on physical (left/right) CSS. The site is right to left, so only
// logical properties are allowed (margin-inline-start, text-align: start, ...).
// A line containing `rtl-ok` is a deliberate exception. Comments are ignored.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CSS_RULES = [
  /\b(?:margin|padding|border)-(?:left|right)\b/,
  /\bborder-(?:top|bottom)-(?:left|right)-radius\b/,
  /(?:^|[;{\s])(?:left|right)\s*:/,
  /\b(?:text-align|float|clear)\s*:\s*(?:left|right)\b/,
];

const SCRIPT_RULES = [
  /\b(?:margin|padding|border)(?:Left|Right)\b/,
  /\b(?:textAlign|float|clear)\s*:\s*["'](?:left|right)["']/,
];

/** Replace comments with spaces, keeping newlines so line numbers stay right. */
function blankComments(text, kind) {
  const keepNewlines = (match) => match.replace(/[^\n]/g, " ");
  let out = text.replace(/\/\*[\s\S]*?\*\//g, keepNewlines);
  if (kind === "script") {
    // `//` not preceded by `:` so URLs in strings survive.
    out = out.replace(/(^|[^:])\/\/.*$/gm, (_m, before) => `${before}`);
  }
  return out;
}

/**
 * Find physical CSS in `text`. `kind` is "css" or "script" (ts/tsx style objects).
 * Returns [{ line, text }] with 1-based line numbers.
 */
export function findPhysical(text, kind) {
  const rules = kind === "css" ? CSS_RULES : SCRIPT_RULES;
  const original = text.split("\n");
  const stripped = blankComments(text, kind).split("\n");
  const hits = [];
  stripped.forEach((line, index) => {
    const source = original[index] ?? "";
    if (source.includes("rtl-ok")) return;
    if (rules.some((rule) => rule.test(line))) {
      hits.push({ line: index + 1, text: source.trim() });
    }
  });
  return hits;
}

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

function kindOf(file) {
  if (file.endsWith(".css")) return "css";
  if (/\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file)) return "script";
  return null;
}

function main() {
  const root = path.join(import.meta.dirname, "..");
  const srcDir = path.join(root, "src");
  let failures = 0;
  for (const file of walk(srcDir)) {
    const kind = kindOf(file);
    if (!kind) continue;
    for (const hit of findPhysical(readFileSync(file, "utf8"), kind)) {
      console.error(`${path.relative(root, file)}:${hit.line}: ${hit.text}`);
      failures += 1;
    }
  }
  if (failures > 0) {
    console.error(`RTL lint: ${failures} physical (left/right) rule(s). Use logical properties.`);
    process.exit(1);
  }
  console.log("RTL lint: ok");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
