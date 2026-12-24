import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type FactItem, FactsList } from "./facts-list";

const html = (items: FactItem[]) =>
  renderToStaticMarkup(
    createElement(FactsList, { items, tone: "navy", columns: { phone: 2, wide: 5 } }),
  );

describe("FactsList", () => {
  it("leaves out a fact that is not known, and shares its room", () => {
    const out = html([
      { label: "תאריך", value: "1 ביוני 1977" },
      { label: "שעה", value: null },
      { label: "קהל", value: null },
      { label: "סוג משחק", value: "בית" },
      { label: "תארים", value: 0 },
    ]);
    expect(out.match(/<dt/g)).toHaveLength(3);
    expect(out).not.toMatch(/שעה|קהל|לא ידוע/);
    expect(out).toContain("--facts-cols-wide:3");
    expect(out).toContain("--facts-cols-phone:2");
  });

  it("draws nothing when no fact is known", () => {
    expect(html([{ label: "שעה", value: null }])).toBe("");
  });
});
