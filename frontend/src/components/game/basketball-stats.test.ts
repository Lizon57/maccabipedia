import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { basketballGame, basketballWithoutAssists } from "@/lib/game/period-stats.fixtures";
import { BasketballStats } from "./basketball-stats";

const html = (game = basketballGame()) =>
  renderToStaticMarkup(createElement(BasketballStats, { boxscore: game }));

describe("BasketballStats", () => {
  it("draws a table per team with abbreviated, explained headings", () => {
    const out = html();
    expect(out).toContain("סטטיסטיקה");
    expect(out.match(/<table/g)).toHaveLength(2);
    expect(out).toContain('<abbr title="ריבאונדים"');
    expect(out).toContain('<abbr title="קליעות מ-2 (קלע/ניסה)"');
    expect(out).toContain("סה״כ");
    expect(out).toContain("57%");
  });

  it("writes the players who did not play and the coach, unknown coach muted", () => {
    const out = html();
    expect(out).toContain("לא שיחקו:");
    expect(out).toContain("ג׳ון דיברתולומיאו");
    expect(out).toContain("עודד קטש");
    expect(out).toContain("לא ידוע");
  });

  it("shows the shirt number 0", () => {
    expect(html()).toMatch(/<td[^>]*>0<\/td>/);
  });

  it("tints the bench and explains the tint", () => {
    const out = html();
    expect(out).toContain("עלה מהספסל");
  });

  it("drops the columns with no data", () => {
    const out = html(basketballWithoutAssists());
    expect(out).not.toContain('title="אסיסטים"');
    expect(out).toContain('title="ריבאונדים"');
  });

  it("keeps the points in view with the names, in the head, every row and the total", () => {
    const out = html();
    const rows = out.match(/<tr/g)?.length;
    expect(out.match(/class="[^"]*sticky[^"]*points-column[^"]*"/g)).toHaveLength(rows ?? 0);
    // The whole name holds the column's width while the name itself may be cut.
    expect(out).toMatch(/data-name="[^"]+"/);
  });

  it("scrolls sideways on a phone: a focusable region with the hint", () => {
    const out = html();
    expect(out).toContain("גללו את הטבלה הצידה לכל הנתונים");
    expect(out).toContain('tabindex="0"');
  });
});

describe("BasketballStats: tint, unknown, single team", () => {
  it("tints the bench rows of a team with flagged starters (one substitute)", () => {
    const out = html();
    expect(out.match(/<tr class="[^"]*tint[^"]*"/g)).toHaveLength(1);
  });

  it("writes an unknown total as – and keeps shirt 0 in the table", () => {
    const game = basketballGame();
    for (const p of game.sides[0]?.players ?? []) {
      if (p.basketball) p.basketball = { ...p.basketball, blocks: null };
    }
    const out = html(game);
    expect(out).toContain("–");
    expect(out).toMatch(/<td[^>]*>0<\/td>/);
  });

  it("draws one table with its name and no tabs for a single team", () => {
    const game = basketballGame();
    const side = game.sides[1];
    if (side) side.players = [];
    const out = html(game);
    expect(out.match(/<table/g)).toHaveLength(1);
    expect(out).not.toContain('role="tablist"');
    // No tab names the team, so its heading shows at every width, with the coach beside it.
    expect(out).not.toContain("tabbed");
    expect(out).toMatch(/<h3[^>]*>מכבי תל אביב<\/h3><p[^>]*>מאמן: /);
  });
});

describe("BasketballStats sticky columns", () => {
  it("sticks the name where the number column ends, at every width", () => {
    const css = readFileSync(new URL("./basketball-stats.module.css", import.meta.url), "utf8");
    expect(css).toMatch(/th\.name-second\s*\{\s*inset-inline-start:\s*var\(--number-width\)/);
    expect(css).toMatch(/\.number\s*\{[^}]*inline-size:\s*var\(--number-width\)/);
    expect(css).not.toMatch(/inset-inline-start:\s*44px/);
  });
});
