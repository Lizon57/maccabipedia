import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type FactItem, FactsList } from "./facts-list";

const html = (items: FactItem[], phone = 2) =>
  renderToStaticMarkup(
    createElement(FactsList, { items, tone: "navy", columns: { phone, wide: 5 } }),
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

  it("puts four facts two and two on a phone, five and three in three columns", () => {
    const facts = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ label: `עובדה ${index}`, value: index }));
    expect(html(facts(4), 3)).toContain("--facts-cols-phone:2");
    expect(html(facts(5), 3)).toContain("--facts-cols-phone:3");
    expect(html(facts(3), 3)).toContain("--facts-cols-phone:3");
  });

  it("gives the odd fact of two columns the whole row", () => {
    const facts = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ label: `עובדה ${index}`, value: index }));
    expect(html(facts(3))).toContain("last-row");
    expect(html(facts(4))).not.toContain("last-row");
    expect(html(facts(1))).not.toContain("last-row");
    expect(html(facts(3), 3)).not.toContain("last-row");
  });

  it("draws nothing when no fact is known", () => {
    expect(html([{ label: "שעה", value: null }])).toBe("");
  });
});
