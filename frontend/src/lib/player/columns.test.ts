import { describe, expect, it } from "vitest";
import { cellsOf } from "../career/columns";
import { isGoalkeeper, perGameCell, playerColumns } from "./columns";
import { guard, hitter, striker, totals } from "./player.fixtures";

const basketballOf = (page: ReturnType<typeof guard>) => {
  if (page.total.basketball === null) throw new Error("not a basketball player");
  return page.total.basketball;
};

const texts = (sport: "basketball" | "volleyball", over = {}) => {
  const page = sport === "basketball" ? guard() : hitter();
  return cellsOf(playerColumns(sport, false), { ...page.total, ...over }).map((c) => c.text);
};

describe("basketball columns", () => {
  it("shows points, points a game with one decimal, and made / tried shots", () => {
    // 90 points in 9 known games = 10.0; 40/80, 10/30, 20/25
    expect(playerColumns("basketball", false).map((c) => c.head)).toEqual([
      "מש׳",
      "נק׳",
      "למשחק",
      "2 נק׳",
      "3 נק׳",
      "עונשין",
      "ריב׳",
      "אס׳",
      "חט׳",
      "נצ׳",
      "הפ׳",
    ]);
    expect(texts("basketball")).toEqual([
      "10",
      "90",
      "10.0",
      "40/80",
      "10/30",
      "20/25",
      "30",
      "15",
      "5",
      "7",
      "3",
    ]);
  });
  it("writes 4 digits with a comma, on both sides of made / tried", () => {
    const many = { ...basketballOf(guard()), two_made: 1012, two_att: 2000 };
    expect(texts("basketball", { basketball: many })[3]).toBe("1,012/2,000");
  });
  it("shows – for an unknown stat and 0 for a real zero", () => {
    const page = guard();
    const empty = { ...basketballOf(page), rebounds: null, steals: 0, two_att: null };
    const cells = texts("basketball", { basketball: empty });
    expect(cells[3]).toBe("–"); // two-pointers never recorded
    expect(cells[6]).toBe("–"); // rebounds
    expect(cells[8]).toBe("0"); // steals: a real 0
  });
  it("shows 0/0 for a known zero of attempts, and – only when not recorded", () => {
    const zero = {
      ...basketballOf(guard()),
      three_made: 0,
      three_att: 0,
      ft_made: null,
      ft_att: null,
    };
    const cells = texts("basketball", { basketball: zero });
    expect(cells[4]).toBe("0/0"); // threes: recorded, none tried
    expect(cells[5]).toBe("–"); // free throws: not recorded
  });
  it("shows thousands with a comma", () => {
    expect(texts("basketball", { scored: 5846, scored_games: 10 })[1]).toBe("5,846");
  });
});

describe("volleyball columns", () => {
  it("has the record without draws", () => {
    expect(playerColumns("volleyball", false).map((c) => c.head)).toEqual([
      "מש׳",
      "נק׳",
      "למשחק",
      "שיא",
      "10+ נק׳",
      "נצ׳",
      "הפ׳",
    ]);
  });
  it("counts per game over the known games, and stars a partial sum", () => {
    const cells = cellsOf(playerColumns("volleyball", false), hitter().total);
    expect(cells[1]).toEqual({ text: "300", star: true });
    expect(cells[2]).toEqual({ text: "10.0" }); // 300 / 30 known games
    expect(cells[3]).toEqual({ text: "15" });
  });
  it("shows no points and no best when none is known", () => {
    const row = totals({
      games: 4,
      scored: null,
      scored_games: 0,
      football: null,
      volleyball: { best: null, ten_plus: null },
    });
    expect(cellsOf(playerColumns("volleyball", false), row).map((c) => c.text)).toEqual([
      "4",
      "–",
      "–",
      "–",
      "–",
      "6",
      "2",
    ]);
  });
});

describe("isGoalkeeper", () => {
  it("is football and the position", () => {
    expect(isGoalkeeper({ sport: "football", position: "goalkeeper" })).toBe(true);
    expect(isGoalkeeper({ sport: "football", position: "attacker" })).toBe(false);
    expect(isGoalkeeper({ sport: "basketball", position: "goalkeeper" })).toBe(false);
  });
});

describe("football columns: old seasons (T32)", () => {
  const find = (key: string) => {
    const column = playerColumns("football", false).find((c) => c.key === key);
    if (column === undefined) throw new Error(key);
    return column;
  };
  it("stars goals and penalties with a game missing, and shows – for what is not known", () => {
    const base = striker().total;
    const old = {
      ...base,
      games: 4,
      scored: 3,
      scored_games: 2,
      football: {
        ...(base.football as NonNullable<typeof base.football>),
        penalties: 1,
        assists: null,
        yellow: null,
        red: null,
        assist_games: 0,
        card_games: 0,
      },
    };
    expect(find("goals").cell(old)).toEqual({ text: "3", star: true });
    expect(find("penalties").cell(old)).toEqual({ text: "1", star: true });
    expect(find("assists").cell(old)).toEqual({ text: "–" });
    expect(find("yellow").cell(old)).toEqual({ text: "–" });
    expect(find("goals").cell({ ...old, scored: null })).toEqual({ text: "–" });
  });
  it("stars assists when only the later games are counted", () => {
    const base = striker().total;
    const mixed = {
      ...base,
      games: 10,
      football: {
        ...(base.football as NonNullable<typeof base.football>),
        assists: 4,
        assist_games: 6,
      },
    };
    expect(find("assists").cell(mixed)).toEqual({ text: "4", star: true });
  });
});

describe("football goals a game (T32)", () => {
  it("divides the shown goals by all his games and stars it when some are not known", () => {
    const base = striker().total;
    // 3 goals, known in 2 of 4 games: 3 / 4 = 0.75, a floor
    const partial = { ...base, games: 4, scored: 3, scored_games: 2 };
    expect(perGameCell("football", partial)).toEqual({ text: "0.75", star: true });
    expect(perGameCell("football", { ...partial, scored_games: 4 })).toEqual({ text: "0.75" });
    expect(perGameCell("football", { ...partial, scored: null })).toEqual({ text: "–" });
    // points keep dividing by the games they are known in
    expect(perGameCell("volleyball", { ...partial, scored: 30, scored_games: 3 })).toEqual({
      text: "10.0",
    });
  });
});
