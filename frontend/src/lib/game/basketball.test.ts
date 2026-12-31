import { describe, expect, it } from "vitest";
import { buildBasketball } from "./basketball";
import { basketballGame, basketballWithoutAssists, stats } from "./period-stats.fixtures";

describe("basketball statistics", () => {
  const model = buildBasketball(basketballGame());
  const [mac, opp] = model?.sides ?? [];

  it("lists the players who played (same minutes: most points first), the others under לא שיחקו", () => {
    expect(mac?.rows.map((r) => r.name)).toEqual(["לוני ווקר", "אושיי בריסט", "טי.ג׳יי ליף"]);
    expect(mac?.notPlayed).toEqual([{ name: "ג׳ון דיברתולומיאו", placeholder: false, href: null }]);
    expect(mac?.coach).toBe("עודד קטש");
    expect(opp?.coach).toBeNull();
  });

  it("tints the bench only on a team whose starters are flagged", () => {
    expect(mac?.rows.map((r) => r.substitute)).toEqual([false, false, true]);
    expect(opp?.rows.every((r) => !r.substitute)).toBe(true);
    expect(model?.hasBench).toBe(true);
  });

  it("keeps a shirt number 0 as a number", () => {
    expect(opp?.rows.map((r) => r.number)).toEqual([11, 0, null]);
    expect(opp?.showNumbers).toBe(true);
  });

  it("writes made/attempts and sums the totals with percentages", () => {
    const columns = model?.columns.map((c) => c.key);
    expect(columns).toEqual([
      "minutes",
      "points",
      "two",
      "three",
      "ft",
      "rebounds",
      "assists",
      "steals",
      "blocks",
      "turnovers",
      "fouls",
    ]);
    const two = columns?.indexOf("two") ?? -1;
    expect(mac?.rows[1]?.cells[two]?.text).toBe("6/8");
    expect(mac?.totals[two]).toEqual({ text: "12/21", percentText: "57%" });
    expect(mac?.totals[1]).toEqual({ text: "54", percentText: null });
  });

  it("shows no percentage when there were no attempts", () => {
    const three = model?.columns.findIndex((c) => c.key === "three") ?? -1;
    const empty = buildBasketball(basketballGame());
    const side = empty?.sides[1];
    expect(side?.totals[three]?.percentText).not.toBeNull(); // the other rows have attempts
    const noAttempts = basketballGame();
    for (const s of noAttempts.sides) {
      for (const p of s.players) {
        if (p.basketball) p.basketball = { ...p.basketball, three_made: 0, three_att: 0 };
      }
    }
    const zero = buildBasketball(noAttempts);
    expect(zero?.sides[0]?.totals[three]).toEqual({ text: "0/0", percentText: null });
  });

  it("marks a stand-in name", () => {
    expect(opp?.rows[2]).toMatchObject({ placeholder: true });
  });

  it("keeps a column nobody recorded, as – in every row and in the total", () => {
    const game = buildBasketball(basketballWithoutAssists());
    expect(game?.columns).toEqual(model?.columns);
    for (const key of ["three", "assists", "steals", "blocks", "turnovers"]) {
      const at = game?.columns.findIndex((c) => c.key === key) ?? -1;
      for (const side of game?.sides ?? []) {
        const cells = [...side.rows.map((r) => r.cells[at]), side.totals[at]];
        expect(cells.map((c) => c?.text)).toEqual(cells.map(() => "–"));
      }
    }
  });

  it("hides the number column of a team with no numbers", () => {
    const game = basketballGame();
    for (const p of game.sides[0]?.players ?? []) p.number = null;
    expect(buildBasketball(game)?.sides[0]?.showNumbers).toBe(false);
  });

  it("is null when no player has a stat line", () => {
    const game = basketballGame();
    for (const s of game.sides) for (const p of s.players) p.basketball = null;
    expect(buildBasketball(game)).toBeNull();
  });
});

describe("basketball row order", () => {
  function names(
    edit: (lines: NonNullable<ReturnType<typeof basketballGame>["sides"][0]>["players"]) => void,
  ) {
    const box = basketballGame();
    const side = box.sides[0];
    if (side) edit(side.players);
    return buildBasketball(box)?.sides[0]?.rows.map((r) => r.name);
  }

  it("puts starters first and the bench after, each by minutes, highest first", () => {
    const order = names((p) => {
      const set = (i: number, starter: boolean, minutes: number | null) => {
        const l = p[i];
        if (!l) return;
        l.starter = starter;
        l.basketball = stats({ minutes, points: 5 });
      };
      set(0, true, 10);
      set(1, true, 30);
      set(2, false, 40);
    });
    expect(order).toEqual(["לוני ווקר", "אושיי בריסט", "טי.ג׳יי ליף"]);
  });

  it("sorts a team with no starters flagged by minutes alone, unknown minutes last, then points, then number", () => {
    const order = names((p) => {
      for (const l of p) l.starter = null;
      const [a, b, c] = p;
      if (a) a.basketball = stats({ minutes: null, points: 3 });
      if (b) b.basketball = stats({ minutes: null, points: 3 });
      if (c) c.basketball = stats({ minutes: 12, points: 0 });
      if (a) a.number = 30;
      if (b) b.number = 7;
    });
    expect(order).toEqual(["טי.ג׳יי ליף", "לוני ווקר", "אושיי בריסט"]);
  });
});

describe("basketball statistics: unknown values and missing teams", () => {
  const withBlocksUnknown = () => {
    const game = basketballGame();
    // Maccabi: no blocks on any line; the opponent has them.
    for (const p of game.sides[0]?.players ?? []) {
      if (p.basketball) p.basketball = { ...p.basketball, blocks: null };
    }
    return buildBasketball(game);
  };

  it("totals a column unknown on every line of a team as – (not 0), the other team as a sum", () => {
    const model = withBlocksUnknown();
    const blocks = model?.columns.findIndex((c) => c.key === "blocks") ?? -1;
    expect(blocks).toBeGreaterThanOrEqual(0);
    expect(model?.sides[0]?.totals[blocks]?.text).toBe("–");
    expect(model?.sides[0]?.rows[0]?.cells[blocks]?.text).toBe("–");
    expect(model?.sides[1]?.totals[blocks]?.text).toBe("0");
  });

  it("totals a made/attempts column unknown on every line as – with no percentage", () => {
    const game = basketballGame();
    for (const p of game.sides[0]?.players ?? []) {
      if (p.basketball) p.basketball = { ...p.basketball, three_made: null, three_att: null };
    }
    const model = buildBasketball(game);
    const three = model?.columns.findIndex((c) => c.key === "three") ?? -1;
    expect(model?.sides[0]?.totals[three]).toEqual({ text: "–", percentText: null });
    expect(model?.sides[1]?.totals[three]?.text).not.toBe("–");
  });

  it("sums only the known values when some lines are unknown", () => {
    const game = basketballGame();
    const first = game.sides[0]?.players[0];
    if (first?.basketball) first.basketball = { ...first.basketball, assists: null };
    const model = buildBasketball(game);
    const assists = model?.columns.findIndex((c) => c.key === "assists") ?? -1;
    // three Maccabi players who played, one unknown: 2 + 2
    expect(model?.sides[0]?.totals[assists]?.text).toBe("4");
    expect(model?.sides[0]?.rows.find((r) => r.line === first?.line)?.cells[assists]?.text).toBe(
      "–",
    );
  });

  it("counts shirt 0 as a number: a team whose only number is 0 shows the column", () => {
    const game = basketballGame();
    for (const p of game.sides[1]?.players ?? []) p.number = null;
    const first = game.sides[1]?.players[0];
    if (first) first.number = 0;
    const opp = buildBasketball(game)?.sides[1];
    expect(opp?.showNumbers).toBe(true);
    expect(opp?.rows[0]?.number).toBe(0);
  });

  it("draws no table for a team with no player rows", () => {
    const game = basketballGame();
    const side = game.sides[1];
    if (side) side.players = [];
    const model = buildBasketball(game);
    expect(model?.sides.map((s) => s.side)).toEqual(["maccabi"]);
  });
});
