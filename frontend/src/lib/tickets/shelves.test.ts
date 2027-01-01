import { describe, expect, it } from "vitest";
import { buildShelves, newestFullSeason } from "./shelves";
import { game, item, list, rows } from "./tickets.fixtures";

const season = (label: string, from: number, count: number) =>
  Array.from({ length: count }, (_, at) => item(from + at, { seasons: [label] }));

describe("newestFullSeason", () => {
  it("is the newest season with five tickets, cards not counted", () => {
    const newer = [...season("2006/07", 20, 4), item(30, { kind: "season_card", games: [] })];
    expect(newestFullSeason(rows([...newer, ...season("2004/05", 1, 5)]))).toBe("2004/05");
    expect(newestFullSeason(rows(newer))).toBeNull();
  });
});

describe("buildShelves", () => {
  const derby = item(40, { games: [game(40, { club_id: 2, group: "international" })] });
  const final = item(41, { games: [game(41, { final: true, group: "cup" })] });
  const all = rows([derby, final, ...season("2004/05", 1, 12)]);

  it("draws the shelves that have items, each 'all' link with the number it opens", () => {
    const shelves = buildShelves(all, list([]).clubs);
    expect(shelves.map((shelf) => [shelf.key, shelf.items.length, shelf.all?.count])).toEqual([
      ["season", 10, 14],
      ["europe", 1, 1],
      ["derby", 1, 1],
      ["finals", 1, undefined],
    ]);
    expect(shelves[0]?.title).toBe("עונת 2004/05");
    expect(shelves[2]?.all?.address).toEqual({ sport: "football", opponent: 2 });
  });

  it("draws none for no rows", () => {
    expect(buildShelves([], [])).toEqual([]);
  });
});
