// Decision numbers stay findable (T123): a `D<n>` cited in the code, the docs or the rules has a
// row in `docs/decisions.md` or its archive, and no number has two rows.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DECISION_FILES, REPO_ROOT } from "./doc-size.mjs";

const CITED_IN = [
  "CLAUDE.md",
  ".claude/agents",
  ".claude/rules",
  ".claude/skills",
  ".github",
  "backend/CLAUDE.md",
  "backend/src",
  "backend/tests",
  "docs",
  "frontend/CLAUDE.md",
  "frontend/src",
  "frontend/e2e",
  "frontend/scripts",
  "scripts",
];
const TEXT = /\.(md|mjs|ts|tsx|css|py|yml)$/;
const HISTORY = /^docs\/(tasks|reviews|planning)\//;
const SELF = "decisions.test.mjs";
// It reads about a thousand files: under a second alone, 8 s beside the back end's tests (T124).
const READ_ALL_MS = 60_000;

/** The numbers with a row, in order, with repeats. */
const rowIds = (text) => [...text.matchAll(/^\|\s*(D\d+)\s*\|/gm)].map((m) => m[1]);

/** The numbers a text cites. `D1-D47` and `D94-D96` cite both ends; `%D7` is a byte of a URL. */
const cited = (text) => [...text.matchAll(/(?<![\w%])D\d{1,3}(?!\w)/g)].map((m) => m[0]);

function files(entry) {
  const full = path.join(REPO_ROOT, entry);
  if (statSync(full).isFile()) return [entry];
  return readdirSync(full, { recursive: true })
    .map((file) => `${entry}/${file.replaceAll("\\", "/")}`)
    .filter((file) => TEXT.test(file) && !file.endsWith(SELF) && !HISTORY.test(file));
}

describe("decision numbers", () => {
  const ids = rowIds(
    DECISION_FILES.map((f) => readFileSync(path.join(REPO_ROOT, f), "utf8")).join("\n"),
  );

  it("reads rows and citations", () => {
    expect(rowIds("| D1 | a |\n| O3 | b |\n|D22| c (D9) |")).toEqual(["D1", "D22"]);
    expect(cited("(D94-D96, D7) %D7%90 D8a XD9")).toEqual(["D94", "D96", "D7"]);
  });

  it("has one row per number", () => {
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("has a row for every number cited", { timeout: READ_ALL_MS }, async () => {
    const known = new Set(ids);
    const missing = await Promise.all(
      CITED_IN.flatMap(files).map(async (file) =>
        cited(await readFile(path.join(REPO_ROOT, file), "utf8"))
          .filter((id) => !known.has(id))
          .map((id) => `${file}: ${id}`),
      ),
    );
    expect(missing.flat()).toEqual([]);
  });
});
