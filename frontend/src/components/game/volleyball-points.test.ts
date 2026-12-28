import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { volleyballGame } from "@/lib/game/period-stats.fixtures";
import { buildVolleyball } from "@/lib/game/volleyball";
import { VolleyballPoints } from "./volleyball-points";

const html = (game = volleyballGame()) => {
  const model = buildVolleyball(game);
  if (!model) throw new Error("the fixture has no points");
  return renderToStaticMarkup(createElement(VolleyballPoints, { model }));
};

describe("VolleyballPoints", () => {
  it("draws a table per team with the points and the footer", () => {
    const out = html();
    expect(out).toContain("שחקנים");
    expect(out.match(/<table/g)).toHaveLength(2);
    expect(out).toContain("נקודות שחקנים");
    expect(out).toContain("מטעויות היריבה");
    expect(out).toContain("סה״כ נקודות");
  });

  it("sizes each bar by the --share variable and gives a 0 no bar", () => {
    const out = html();
    expect(out).toContain("--share:100%");
    expect(out).toContain("--share:60.9%");
    expect(out.match(/class="[^"]*bar[^"]*"/g)).toHaveLength(2);
  });

  it("lists who did not play with the number, and the coach", () => {
    const out = html();
    expect(out.replace(/<[^>]+>/g, "")).toContain("לא שיחקו: יגור מוטורני (4), גיא כהן");
    expect(out).toContain("גיא כהן");
    expect(out).toContain("גל גלילי");
  });

  it("reads an unknown number as 'מספר לא ידוע' and an unknown name as 'לא ידוע'", () => {
    const out = html();
    expect(out).toContain("מספר לא ידוע");
    expect(out).toContain("לא ידוע");
  });
});

describe("VolleyballPoints: shirt 0 and a single team", () => {
  it("shows shirt number 0 and does not read it as unknown", () => {
    const game = volleyballGame();
    const first = game.sides[0]?.players[0];
    if (first) first.number = 0;
    const out = html(game);
    expect(out).toMatch(/<td[^>]*>0<\/td>/);
  });

  it("draws one table and no tabs for a team-less opponent", () => {
    const game = volleyballGame();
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
  it("covers the name's cell with the player's link, not the line under the table", () => {
    const model = buildVolleyball(volleyballGame());
    if (!model) throw new Error("the fixture has no points");
    for (const side of model.sides) {
      for (const row of [...side.rows, ...side.notPlayed]) row.href = "/players/1";
    }
    const out = renderToStaticMarkup(createElement(VolleyballPoints, { model }));
    expect(out).toMatch(/<th [^>]*_name-cell_[^>]*><a [^>]*_cover_/);
    expect(out.match(/<p [\s\S]*?<\/p>/g)?.join("")).not.toMatch(/_cover_/);
  });
});
