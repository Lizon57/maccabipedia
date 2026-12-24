import { describe, expect, it } from "vitest";
import { volleyballGame } from "./period-stats.fixtures";
import { buildVolleyball } from "./volleyball";

describe("volleyball players", () => {
  const model = buildVolleyball(volleyballGame());
  const [mac, opp] = model?.sides ?? [];

  it("lists the players who played with a bar scaled to the top scorer, 0 muted without a bar", () => {
    expect(mac?.rows.map((r) => [r.name, r.points, r.share, r.muted])).toEqual([
      ["גנדי סוקולוב", 23, 100, false],
      ["ג׳יאנלוקה גראסו", 14, 60.9, false],
      ["סאם בורגי", 0, 0, true],
    ]);
  });

  it("lists who did not play with the number when known", () => {
    expect(mac?.notPlayed).toEqual([
      { name: "יגור מוטורני", placeholder: false, href: null, number: 4 },
      { name: "גיא כהן", placeholder: false, href: null, number: null },
    ]);
    expect(mac?.coach).toBe("גל גלילי");
  });

  it("builds the footer: player points, the opponent's errors, the total", () => {
    expect(mac?.footer).toEqual({ playerPoints: 37, opponentErrors: 68, totalPoints: 105 });
  });

  it("has no points column and no footer for a team with no recorded points", () => {
    expect(opp?.hasPoints).toBe(false);
    expect(opp?.footer).toBeNull();
    expect(opp?.rows.map((r) => [r.points, r.share, r.muted])).toEqual([
      [null, 0, false],
      [null, 0, false],
    ]);
    expect(model?.hasPoints).toBe(true);
  });

  it("never shows a negative error count", () => {
    const game = volleyballGame();
    const side = game.sides[0];
    if (side) side.total_points = 30; // fewer than the players' 37
    const footer = buildVolleyball(game)?.sides[0]?.footer;
    expect(footer).toEqual({ playerPoints: 37, opponentErrors: null, totalPoints: 30 });
  });

  it("hides the errors and the total when the sets are unknown", () => {
    const game = volleyballGame();
    const side = game.sides[0];
    if (side) side.total_points = null;
    expect(buildVolleyball(game)?.sides[0]?.footer).toEqual({
      playerPoints: 37,
      opponentErrors: null,
      totalPoints: null,
    });
  });

  it("keeps a missing number empty and marks a stand-in", () => {
    expect(opp?.rows.map((r) => [r.number, r.placeholder])).toEqual([
      [7, false],
      [null, true],
    ]);
  });
});

describe("volleyball row order", () => {
  it("sorts by points, highest first, then shirt number (none last), then the wiki's order", () => {
    const box = volleyballGame();
    const side = box.sides[0];
    if (!side) throw new Error("no side");
    const [a, b, c] = side.players;
    if (a && b && c) {
      a.points = 4;
      a.number = 9;
      b.points = 4;
      b.number = 3;
      c.points = 10;
      c.number = null;
    }
    const names = buildVolleyball(box)?.sides[0]?.rows.map((r) => r.name);
    expect(names).toEqual([c?.person.name, b?.person.name, a?.person.name]);
  });

  it("keeps a names-only team by shirt number, then the wiki's order", () => {
    const opp = buildVolleyball(volleyballGame())?.sides[1];
    const numbers = opp?.rows.map((r) => r.number) ?? [];
    expect(numbers).toEqual([...numbers].sort((x, y) => (x ?? 1e9) - (y ?? 1e9)));
  });
});

describe("volleyball players: edge values and missing teams", () => {
  it("keeps an error count of exactly 0", () => {
    const game = volleyballGame();
    const side = game.sides[0];
    if (side) side.total_points = 37; // the players' own sum
    expect(buildVolleyball(game)?.sides[0]?.footer).toEqual({
      playerPoints: 37,
      opponentErrors: 0,
      totalPoints: 37,
    });
  });

  it("counts shirt 0 as a number", () => {
    const game = volleyballGame();
    for (const p of game.sides[1]?.players ?? []) p.number = null;
    const first = game.sides[1]?.players[0];
    if (first) first.number = 0;
    const opp = buildVolleyball(game)?.sides[1];
    expect(opp?.showNumbers).toBe(true);
    expect(opp?.rows[0]?.number).toBe(0);
  });

  it("draws no table for a team with no player rows", () => {
    const game = volleyballGame();
    const side = game.sides[1];
    if (side) side.players = [];
    expect(buildVolleyball(game)?.sides.map((s) => s.side)).toEqual(["maccabi"]);
  });
});
