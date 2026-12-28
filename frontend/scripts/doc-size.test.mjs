import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { docSizes, LIMITS_KB, longestRow, report } from "./doc-size.mjs";

let root;
beforeAll(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "mp-docs-"));
  for (const name of Object.keys(LIMITS_KB)) {
    if (name.endsWith("/")) mkdirSync(path.join(root, name), { recursive: true });
  }
  writeFileSync(path.join(root, "docs", "pages", "b.md"), "x".repeat(10));
  writeFileSync(path.join(root, "docs", "pages", "a.md"), "x".repeat(20));
  // Hebrew is 2 bytes a letter: the limit is in bytes, as `wc -c` counts.
  writeFileSync(path.join(root, "docs", "frontend.md"), "א".repeat(5));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("docSizes", () => {
  it("counts bytes, lists each page and marks a missing doc", () => {
    const sizes = docSizes(root);
    const of = (file) => sizes.find((entry) => entry.file === file);
    expect(of("docs/frontend.md")).toMatchObject({ bytes: 10, limit: 11 * 1024 });
    expect(sizes.filter((e) => e.file.startsWith("docs/pages/")).map((e) => e.file)).toEqual([
      "docs/pages/a.md",
      "docs/pages/b.md",
    ]);
    expect(of("docs/roadmap.md").bytes).toBeNull();
  });
});

describe("longestRow", () => {
  it("looks only at decision rows", () => {
    const text = `| ID | Decision |\n| D1 | short |\r\n| D2 | ${"א".repeat(30)} |\n${"y".repeat(99)}\n`;
    expect(longestRow(text)).toEqual({ id: "D2", length: 39 });
  });
});

describe("report", () => {
  const doc = (bytes) => [{ file: "a.md", bytes, limit: 1000 }];
  const row = (length) => ({ id: "D7", length });

  it("passes at the limit, warning over 95%", () => {
    expect(report(doc(950), row(500))).toMatchObject({ code: 0 });
    expect(report(doc(950), null).lines[0]).not.toContain("trim");
    expect(report(doc(951), null).lines[0]).toContain("over 95%");
    expect(report(doc(1000), null).code).toBe(0);
  });

  it("only counts the docs with room", () => {
    const sizes = [...doc(800), ...doc(801), ...doc(1)];
    const { lines, code } = report(sizes, null);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("801 bytes");
    expect(lines[1]).toContain("2 more docs");
    expect(code).toBe(0);
  });

  it("fails for a missing doc", () => {
    expect(report(doc(null), null).code).toBe(1);
  });

  it("fails for a doc or a row over its limit", () => {
    expect(report(doc(1001), null).code).toBe(1);
    expect(report(doc(1), row(501)).code).toBe(1);
  });
});
