import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { searchKey } from "./search-key";

// The cases the back end's `match_key` is tested with too: one file, so the typed text and the
// stored `search` of a song row can never drift apart.
const CASES = JSON.parse(
  readFileSync(
    path.join(
      import.meta.dirname,
      "..",
      "..",
      "..",
      "backend",
      "tests",
      "text",
      "match_key_cases.json",
    ),
    "utf8",
  ),
) as { raw: string; key: string }[];

describe("searchKey", () => {
  it("gives every shared case the key the back end gives", () => {
    expect(CASES.length).toBeGreaterThan(5);
    for (const { raw, key } of CASES) expect(searchKey(raw), raw).toBe(key);
  });

  it("is its own fixed point", () => {
    for (const { key } of CASES) expect(searchKey(key)).toBe(key);
  });
});
