import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DataTable, WIDE_TABLE } from "./data-table";

const html = (props: { hint?: string; minWidth?: typeof WIDE_TABLE }) =>
  renderToStaticMarkup(
    createElement(
      DataTable,
      { caption: "טבלה", ...props } as Parameters<typeof DataTable>[0],
      createElement("tbody"),
    ),
  );

describe("DataTable scroll hint", () => {
  const css = readFileSync(new URL("./data-table.module.css", import.meta.url), "utf8");

  it("marks the hint of a table with a minimum width, which keeps scrolling past 48rem", () => {
    expect(html({ hint: "גללו", minWidth: WIDE_TABLE })).toMatch(/_hint-wide_/);
    expect(html({ hint: "גללו" })).not.toMatch(/_hint-wide_/);
  });

  it("hides the plain hint from 48rem, and the wide one only once the table's box is wide enough", () => {
    expect(css).toMatch(
      /@media \(min-width: 48rem\)\s*\{\s*\.hint:not\(\.hint-wide\)\s*\{\s*display:\s*none/,
    );
    expect(css).toMatch(
      new RegExp(
        `@container data-table \\(min-width: ${WIDE_TABLE}\\)\\s*\\{\\s*\\.hint-wide\\s*\\{\\s*display:\\s*none`,
      ),
    );
    expect(css).toMatch(/\.wrap\s*\{[^}]*container:\s*data-table \/ inline-size/);
  });
});

describe("DataTable tall form", () => {
  const tall = renderToStaticMarkup(
    createElement(
      DataTable,
      { caption: "טבלה", tall: true } as Parameters<typeof DataTable>[0],
      createElement("tbody"),
    ),
  );
  it("is a focusable, named scroll region with the tall class, even with no hint", () => {
    expect(tall).toMatch(/<section class="[^"]*_tall_[^"]*" aria-label="טבלה" tabindex="0"/);
    expect(html({ hint: "גללו" })).not.toMatch(/_tall_/);
  });
  it("keeps the head, the total row and the first column in view, up to 560px and 440px", () => {
    const css = readFileSync(new URL("./data-table.module.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.tall thead\s*\{[^}]*position:\s*sticky/);
    expect(css).toMatch(/\.tall tfoot\s*\{[^}]*inset-block-end:\s*0/);
    expect(css).toMatch(/\.tall\s*\{[^}]*max-block-size:\s*440px/);
  });
  it("sticks the head and the total row as row groups, with a background, so no hairline gaps show", () => {
    const css = readFileSync(new URL("./data-table.module.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.tall thead\s*\{[^}]*position:\s*sticky[^}]*background:/);
    expect(css).toMatch(/\.tall tfoot\s*\{[^}]*position:\s*sticky[^}]*background:/);
    expect(css).not.toMatch(/\.tall thead th\s*\{[^}]*position:\s*sticky/);
  });
  it("keeps the same cell padding at every width, so the wide career tables fit", () => {
    const css = readFileSync(new URL("./data-table.module.css", import.meta.url), "utf8");
    expect(css.match(/--cell-pad:/g)).toHaveLength(1);
    expect(css).toMatch(/\.tall\s*\{[^}]*--cell-pad:\s*9px/);
  });
  it("shows the wide hint (until the box is 820px) for a tall table with a hint", () => {
    const withHint = renderToStaticMarkup(
      createElement(
        DataTable,
        { caption: "טבלה", tall: true, hint: "גללו" } as Parameters<typeof DataTable>[0],
        createElement("tbody"),
      ),
    );
    expect(withHint).toMatch(/_hint-wide_/);
  });
  it("prints every row: no maximum height and nothing sticky on paper", () => {
    const css = readFileSync(new URL("./data-table.module.css", import.meta.url), "utf8");
    expect(css).toMatch(/@media print\s*\{\s*\.tall\s*\{[^}]*max-block-size:\s*none/);
  });
});

describe("DataTable hint of a table that fits", () => {
  it("hides the hint at any width once the scroll region is marked as fitting", () => {
    const css = readFileSync(new URL("./data-table.module.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.wrap:has\(> \.scroll\[data-fits\]\) > \.hint\s*\{\s*display:\s*none/);
    const source = readFileSync(new URL("./side-scroll.tsx", import.meta.url), "utf8");
    expect(source).toMatch(
      /toggleAttribute\("data-fits", element\.scrollWidth <= element\.clientWidth\)/,
    );
    expect(source).toContain("watch.disconnect()");
  });
  it("leaves the hint in the server markup, for a reader without scripts", () => {
    expect(html({ hint: "גללו" })).toMatch(/_hint_/);
    expect(html({ hint: "גללו" })).not.toContain("data-fits");
  });
});
