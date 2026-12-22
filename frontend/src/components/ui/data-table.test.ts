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
