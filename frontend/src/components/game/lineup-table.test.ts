import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { mkBoxscore } from "@/lib/game/boxscore.fixtures";
import { buildLineups, type LineupSide } from "@/lib/game/lineups";
import { LineupTable } from "./lineup-table";

function side(numbers: boolean): LineupSide {
  const box = mkBoxscore({
    maccabi: [
      { name: "שוער ראשון", number: numbers ? 1 : null, starter: true, goalkeeper: true },
      { name: "קפטן שני", number: numbers ? 4 : null, starter: true, captain: true },
      { name: "בלי מספר", number: null, starter: true },
    ],
    opponent: [{ name: "יריב", starter: true }],
    events: [],
  });
  const built = buildLineups(box)[0];
  if (!built) throw new Error("no side");
  return built;
}

const html = (s: LineupSide) => renderToStaticMarkup(createElement(LineupTable, { side: s }));
const count = (out: string, text: string) => out.split(text).length - 1;

describe("LineupTable badges and numbers", () => {
  it("puts the glove and armband after the number when the team has numbers", () => {
    const out = html(side(true));
    expect(out).toContain("מס׳");
    expect(count(out, 'aria-label="שוער"')).toBe(1);
    expect(count(out, 'aria-label="קפטן"')).toBe(1);
    // In the number column, before the name cell.
    expect(out.indexOf('aria-label="שוער"')).toBeLessThan(out.indexOf("שוער ראשון"));
  });

  it("with no number column keeps the glove and armband, after the name", () => {
    const out = html(side(false));
    expect(out).not.toContain("מס׳");
    expect(count(out, 'aria-label="שוער"')).toBe(1);
    expect(count(out, 'aria-label="קפטן"')).toBe(1);
    expect(out.indexOf('aria-label="שוער"')).toBeGreaterThan(out.indexOf("שוער ראשון"));
    expect(out.indexOf('aria-label="קפטן"')).toBeGreaterThan(out.indexOf("קפטן שני"));
  });

  it("reads a missing number as מספר לא ידוע to screen readers, and a number 0 as 0", () => {
    const out = html(side(true));
    expect(out).toContain("מספר לא ידוע");
    const zero = mkBoxscore({
      maccabi: [{ name: "אפס", number: 0, starter: true }],
      opponent: [],
      events: [],
    });
    const zeroSide = buildLineups(zero)[0];
    const zeroOut = zeroSide ? html(zeroSide) : "";
    expect(zeroOut).not.toContain("מספר לא ידוע");
    expect(zeroOut).toContain(">0<");
  });
});

describe("the whole name cell is the link", () => {
  it("covers the name's cell with the player's link", () => {
    const built = side(true);
    const out = html({
      ...built,
      rows: built.rows.map((row) => ({ ...row, href: "/players/1" })),
    });
    expect(out).toMatch(/<th [^>]*_name-th_[^>]*>[\s\S]*?<a [^>]*_cover_/);
  });
});
