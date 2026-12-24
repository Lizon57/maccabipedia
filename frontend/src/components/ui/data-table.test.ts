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
  it("marks the hint of a table with a minimum width, which keeps scrolling past 48rem", () => {
    expect(html({ hint: "גללו", minWidth: WIDE_TABLE })).toMatch(/_hint-wide_/);
    expect(html({ hint: "גללו" })).not.toMatch(/_hint-wide_/);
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
});

describe("DataTable hint of a table that fits", () => {
  it("leaves the hint in the server markup, for a reader without scripts", () => {
    expect(html({ hint: "גללו" })).toMatch(/_hint_/);
    expect(html({ hint: "גללו" })).not.toContain("data-fits");
  });
});
