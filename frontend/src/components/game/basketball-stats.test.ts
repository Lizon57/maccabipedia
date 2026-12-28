import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildBasketball } from "@/lib/game/basketball";
import { basketballGame } from "@/lib/game/period-stats.fixtures";
import { SIDE_SCROLL_HINT } from "@/lib/labels";
import { BasketballStats } from "./basketball-stats";

const html = (game = basketballGame()) => {
  const model = buildBasketball(game);
  if (!model) throw new Error("the fixture has no statistics");
  return renderToStaticMarkup(createElement(BasketballStats, { model }));
};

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

  it("tints the bench and explains the tint", () => {
    const out = html();
    expect(out).toContain("עלה מהספסל");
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
    expect(out).toContain(SIDE_SCROLL_HINT);
    expect(out).toContain('tabindex="0"');
  });
});

describe("BasketballStats: tint, unknown, single team", () => {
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

describe("the whole name cell is the link", () => {
  it("covers the sticky name cell with the player's link, not the line under the table", () => {
    const model = buildBasketball(basketballGame());
    if (!model) throw new Error("the fixture has no statistics");
    for (const side of model.sides) {
      for (const row of [...side.rows, ...side.notPlayed]) row.href = "/players/1";
    }
    const out = renderToStaticMarkup(createElement(BasketballStats, { model }));
    expect(out).toMatch(/<th [^>]*_sticky_[^>]*>.*?<a [^>]*_cover_/);
    expect(out.match(/<p [\s\S]*?<\/p>/g)?.join("")).not.toMatch(/_cover_/);
  });
});
