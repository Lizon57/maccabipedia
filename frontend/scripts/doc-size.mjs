// The size limits of the docs (D123), in one place: the docs over 80% of their limit with the room
// left (the others only counted: an agent reads this output), and the longest decision row. Usage (repo root): pnpm docs-size
// Exit 1 when a doc or a row is over its limit, or a limited doc is missing.
// A doc over 95% is trimmed by the task that finds it.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHOW_AT = 0.8;
const WARN_AT = 0.95;

/** Limits in KB (1,024 bytes) under `docs/`; a name ending in `/` is the limit of each `.md` file in it. */
export const LIMITS_KB = {
  "frontend.md": 11,
  "frontend-checks.md": 4,
  "pages/": 6,
  "roadmap.md": 8,
  "roadmap-parked.md": 8,
  "roadmap/": 2,
  "tasks/": 8,
  "data-pipeline.md": 20,
  "data-sources.md": 8,
};

/** `decisions.md` has no total: a limit of characters per row. */
export const ROW_LIMIT = 500;

/** One entry per limited file; a file that is named but missing has `bytes: null`. */
export function docSizes(docsDir) {
  const entries = [];
  for (const [name, kb] of Object.entries(LIMITS_KB)) {
    const files = name.endsWith("/")
      ? readdirSync(path.join(docsDir, name))
          .filter((file) => file.endsWith(".md"))
          .sort()
          .map((file) => name + file)
      : [name];
    for (const file of files) {
      const full = path.join(docsDir, file);
      const bytes = existsSync(full) ? statSync(full).size : null;
      entries.push({ file, bytes, limit: kb * 1024 });
    }
  }
  return entries;
}

/** The longest `| D<n> | ...` row, in characters: `{id, length}`, or null without rows. */
export function longestRow(text) {
  let longest = null;
  for (const line of text.split(/\r?\n/)) {
    const id = /^\|\s*(D\d+)\s*\|/.exec(line)?.[1];
    const length = [...line].length;
    if (id && length > (longest?.length ?? 0)) longest = { id, length };
  }
  return longest;
}

/** The lines to print and the exit code. */
export function report(sizes, row) {
  const lines = [];
  let over = false;
  let roomy = 0;
  const note = (part, limit) => {
    if (part > limit) {
      over = true;
      return "  OVER";
    }
    return part > limit * WARN_AT ? "  over 95%: trim" : "";
  };
  for (const { file, bytes, limit } of sizes) {
    if (bytes === null) {
      lines.push(`${file.padEnd(28)} MISSING`);
      over = true;
      continue;
    }
    if (bytes <= limit * SHOW_AT) {
      roomy += 1;
      continue;
    }
    const percent = `${((100 * bytes) / limit).toFixed(1)}%`;
    lines.push(
      `${file.padEnd(28)} ${String(bytes).padStart(6)} bytes  room ${String(limit - bytes).padStart(6)}  ${percent.padStart(6)}${note(bytes, limit)}`,
    );
  }
  if (roomy > 0) lines.push(`${roomy} more docs under ${SHOW_AT * 100}% of their limit`);
  if (row) {
    lines.push(
      `longest decision row: ${row.id}, ${row.length} of ${ROW_LIMIT} characters${row.length > ROW_LIMIT ? "  OVER" : ""}`,
    );
    over ||= row.length > ROW_LIMIT;
  }
  return { lines, code: over ? 1 : 0 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const docs = path.join(REPO_ROOT, "docs");
  const { lines, code } = report(
    docSizes(docs),
    longestRow(readFileSync(path.join(docs, "decisions.md"), "utf8")),
  );
  console.log(lines.join("\n"));
  process.exit(code);
}
