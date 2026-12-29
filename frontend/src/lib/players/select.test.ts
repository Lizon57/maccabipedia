import { describe, expect, it } from "vitest";
import { searchKey } from "../search-key";
import { parsePlayersAddress } from "./address";
import { playerRow } from "./players.fixtures";
import { decadeOptions, listModel, rowModel, scoredUnit, selectPlayers } from "./select";

const filters = (params: Record<string, string> = {}) =>
  parsePlayersAddress({ tab: "all", ...params });

const rows = [
  playerRow({ name: "ב", games: 5, scored: null, last_game: "2020-01-01" }),
  playerRow({ name: "א", games: 5, scored: 0, last_game: "1990-01-01", position: null }),
  playerRow({
    name: "ג'ון",
    search: `${searchKey("ג'ון")} john smith`,
    games: 9,
    scored: 4,
    decades: [1970, 1980],
    last_game: "1981-01-01",
  }),
];
const noPhoto = () => null;
const names = (params?: Record<string, string>) =>
  selectPlayers(rows, filters(params)).map((row) => row.name);

describe("selectPlayers", () => {
  it("sorts by games and breaks a tie by name", () => {
    expect(names()).toEqual(["ג'ון", "א", "ב"]);
  });

  it("puts an unknown number after 0", () => {
    expect(names({ sort: "scored" })).toEqual(["ג'ון", "א", "ב"]);
  });

  it("sorts by name and by the last game", () => {
    expect(names({ sort: "name" })).toEqual(["א", "ב", "ג'ון"]);
    expect(names({ sort: "newest" })).toEqual(["ב", "א", "ג'ון"]);
  });

  it("finds a name without its geresh, and the foreign name", () => {
    expect(names({ q: "גון" })).toEqual(["ג'ון"]);
    expect(names({ q: "Smith" })).toEqual(["ג'ון"]);
  });

  it("filters by position, none included, and by decade", () => {
    expect(names({ position: "none" })).toEqual(["א"]);
    expect(names({ decade: "1970" })).toEqual(["ג'ון"]);
    expect(names({ position: "coach" })).toEqual([]);
  });
});

describe("rowModel", () => {
  const spell = (first_year: number, last_year: number, current = false) => ({
    first_year,
    last_year,
    current,
  });

  it("lists up to two spells", () => {
    const view = rowModel(
      playerRow({ spells: [spell(1990, 1990), spell(1995, 2026, true)] }),
      null,
    );
    expect(view.years).toEqual([
      { text: "1990", ltr: true },
      { text: "1995–היום", ltr: false },
    ]);
    expect(view.seasonsNote).toBeNull();
  });

  it("gives more spells as first to last with the seasons", () => {
    const view = rowModel(
      playerRow({ seasons: 7, spells: [spell(1974, 1975), spell(1977, 1978), spell(1980, 1983)] }),
      null,
    );
    expect(view.years).toEqual([{ text: "1974–1983", ltr: true }]);
    expect(view.seasonsNote).toBe("(7 עונות)");
  });

  it("writes one goal or point in the singular", () => {
    expect(rowModel(playerRow({ scored: 1 }), null).oneScored).toBe(true);
    expect([scoredUnit("football", true), scoredUnit("basketball", true)]).toEqual([
      "שער",
      "נקודה",
    ]);
  });

  it("says unknown with a dash and a partial number with a star", () => {
    expect(rowModel(playerRow({ scored: null }), null).scored).toBe("–");
    expect(rowModel(playerRow({ scored: 1200, scored_partial: true }), null).scored).toBe("1,200*");
  });
});

describe("listModel", () => {
  const many = Array.from({ length: 60 }, (_, at) => playerRow({ games: 100 - at }));

  it("shows 50 and offers the rest", () => {
    const view = listModel(many, filters(), noPhoto);
    expect([view.found, view.rows.length, view.more]).toEqual([60, 50, 10]);
    const all = listModel(many, filters({ show: "100" }), noPhoto);
    expect([all.more, all.nextId]).toEqual([0, null]);
    // The focus after the press: the first of the rows it adds.
    expect(view.nextId).toBe(all.rows[50]?.id);
  });

  it("has the footnote only when a mark is on screen", () => {
    const hidden = [...many, playerRow({ games: 1, scored: null })];
    expect(listModel(hidden, filters(), noPhoto).note).toBe(false);
    expect(listModel(hidden, filters({ show: "100" }), noPhoto).note).toBe(true);
  });
});

describe("listModel's photos", () => {
  it("asks only for the photos of the rows it shows", () => {
    const asked: number[] = [];
    const list = Array.from({ length: 60 }, (_, at) => playerRow({ games: 100 - at }));
    const view = listModel(list, filters(), (id) => {
      asked.push(id);
      return { src: `photo-${id}`, position: "50% 0%" };
    });
    expect(asked).toHaveLength(50);
    expect(view.rows[0]?.photo?.src).toBe(`photo-${view.rows[0]?.id}`);
  });
});

describe("decadeOptions", () => {
  it("lists the decades played in, newest first", () => {
    expect(decadeOptions([playerRow({ decades: [1970, 2000] })]).map((o) => o.label)).toEqual([
      "כל השנים",
      "שנות ה־2000",
      "שנות ה־70",
    ]);
  });
});
