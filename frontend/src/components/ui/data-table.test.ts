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

describe("DataTable deferred form", () => {
  const draw = (props: { tall?: boolean; deferred?: boolean }) =>
    renderToStaticMarkup(
      createElement(
        DataTable,
        { caption: "טבלה", ...props } as Parameters<typeof DataTable>[0],
        createElement("tbody"),
      ),
    );
  it("is only for a tall table, and only when asked", () => {
    // On a box round the scroll region, never on the region: a skipped region cannot be scrolled.
    expect(draw({ tall: true, deferred: true })).toMatch(
      /<div class="[^"]*_deferred_[^"]*"><section class="[^"]*_tall_/,
    );
    expect(draw({ tall: true })).not.toMatch(/_deferred_/);
    // A caller whose count crosses the threshold passes `false`: the same plain box stays round the
    // region, so React keeps the region (and its scroll place) when the class comes and goes.
    const off = draw({ tall: true, deferred: false });
    expect(off).toMatch(/<div><section class="[^"]*_tall_/);
    expect(off).not.toMatch(/_deferred_/);
    expect(draw({ deferred: true })).not.toMatch(/_deferred_/);
  });
});

describe("DataTable hint of a table that fits from 16rem", () => {
  it("marks the hint, so its CSS hides it from the server markup on", () => {
    const draw = (fitsFrom16rem: boolean) =>
      renderToStaticMarkup(
        createElement(
          DataTable,
          { caption: "טבלה", hint: "גללו", fitsFrom16rem } as Parameters<typeof DataTable>[0],
          createElement("tbody"),
        ),
      );
    expect(draw(true)).toMatch(/_hint-fits_/);
    expect(draw(false)).not.toMatch(/_hint-fits_/);
  });
});
