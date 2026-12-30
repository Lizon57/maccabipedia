// The size limits of the docs and of what agents are given to read (D123, D195), in one place: those
// over 80% of their limit with the room left (the others only counted: an agent reads this output),
// and the longest decision row. Usage (repo root): pnpm docs-size
// Exit 1 when a doc or a row is over its limit, or a limited doc is missing.
// Who shortens a doc over 95%, and when: `.claude/rules/docs.md`.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHOW_AT = 0.8;
const WARN_AT = 0.95;

/** Limits in KB (1,024 bytes) by path from the repo root; one ending in `/` is the limit of each `.md` file in it. */
export const LIMITS_KB = {
  // Loaded for every agent, or with the kind of file it opens: each KB is paid again and again.
  "CLAUDE.md": 6,
  "frontend/CLAUDE.md": 3,
  "backend/CLAUDE.md": 3,
  ".claude/rules/": 3,
  ".claude/agents/": 5,
  ".claude/skills/task/SKILL.md": 6,
  "docs/README.md": 4,
  "docs/conventions.md": 2,
  "docs/decisions.md": 8,
  "docs/api.md": 10,
  "docs/games.md": 7,
  "docs/architecture.md": 4,
  "docs/stack.md": 4,
  "docs/frontend.md": 11,
  "docs/frontend-checks.md": 4,
  "docs/pages/": 8,
  "docs/roadmap.md": 8,
  "docs/roadmap-parked.md": 8,
  "docs/roadmap/": 2,
  "docs/tasks/": 8,
  "docs/data-pipeline.md": 20,
  "docs/data-sources.md": 8,
};

/** A decision row, in characters, in `decisions.md` and in the archive (which has no total). */
export const ROW_LIMIT = 500;

export const DECISION_FILES = ["docs/decisions.md", "docs/decisions-archive.md"];

/** One entry per limited file; a file that is named but missing has `bytes: null`. */
export function docSizes(root) {
  const entries = [];
  for (const [name, kb] of Object.entries(LIMITS_KB)) {
    const files = name.endsWith("/")
      ? readdirSync(path.join(root, name))
          .filter((file) => file.endsWith(".md"))
          .sort()
          .map((file) => name + file)
      : [name];
    for (const file of files) {
      const full = path.join(root, file);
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
      lines.push(`${file.padEnd(36)} MISSING`);
      over = true;
      continue;
    }
    if (bytes <= limit * SHOW_AT) {
      roomy += 1;
      continue;
    }
    const percent = `${((100 * bytes) / limit).toFixed(1)}%`;
    lines.push(
      `${file.padEnd(36)} ${String(bytes).padStart(6)} bytes  room ${String(limit - bytes).padStart(6)}  ${percent.padStart(6)}${note(bytes, limit)}`,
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
  const rows = DECISION_FILES.map((file) => readFileSync(path.join(REPO_ROOT, file), "utf8"));
  const { lines, code } = report(docSizes(REPO_ROOT), longestRow(rows.join("\n")));
  console.log(lines.join("\n"));
  process.exit(code);
}
