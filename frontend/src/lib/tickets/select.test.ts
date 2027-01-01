import { describe, expect, it } from "vitest";
import { fitting, seasonOptions, selectTickets, shownGame, ticketRows } from "./select";
import { filters, game, item, list, rows } from "./tickets.fixtures";

const TWO = item(1, {
  games: [game(11), game(12, { club_id: 2, group: "cup" })],
  search: "חיפה 2004",
});
const CARD = item(2, { kind: "season_card", seasons: ["2004/05", "2005/06"], games: [] });
const OTHER = item(3, { seasons: ["1999/00"], games: [game(13, { group: null })] });
const ids = (query: Record<string, string>) =>
  selectTickets(rows([TWO, CARD, OTHER]), filters(query)).matches.map((row) => row.wiki_page_id);

describe("selectTickets", () => {
  it("picks by any of an item's seasons and clubs, in the rows' order", () => {
    expect(ids({})).toEqual([1, 2, 3]);
    expect(ids({ season: "2005-06" })).toEqual([2]);
    expect(ids({ opponent: "2" })).toEqual([1]);
    expect(ids({ kind: "card" })).toEqual([2]);
    expect(ids({ group: "cup" })).toEqual([1]);
    expect(ids({ opponent: "1", group: "cup" })).toEqual([]);
    expect(ids({ q: "חיפה" })).toEqual([1]);
    expect(ids({ sport: "basketball" })).toEqual([]);
  });

  it("counts each chip by the other filters, an item once", () => {
    const other = item(5, { games: [game(15)] });
    const all = ticketRows([list([TWO, CARD, other]), list([item(4)], "basketball")]);
    const { counts } = selectTickets(all, filters({ opponent: "2", kind: "ticket" }));
    // the chosen branch keeps the opponent; a press on another drops it, so its number does too
    expect(counts.sport).toEqual({ football: 1, basketball: 1, volleyball: 0 });
    expect(counts.kind).toEqual({ ticket: 1, card: 0 });
    expect(counts.group).toEqual({ league: 0, cup: 1, international: 0 });
  });
});

describe("a search that starts with a digit", () => {
  const days = rows(
    [1, 11, 21].map((day) =>
      item(day, { search: `2004/05 ${day}-12-2026 ${day}.12.2026 ${day} בדצמבר 2026` }),
    ),
  );
  const found = (q: string) =>
    selectTickets(days, filters({ q })).matches.map((row) => row.wiki_page_id);

  it("matches only at a word's start, for every spelling", () => {
    expect(found("1.12.2026")).toEqual([1]);
    expect(found("1-12")).toEqual([1]);
    expect(found("1 בדצמבר 2026")).toEqual([1]);
    expect(found("11.12")).toEqual([11]);
    expect(found("12.2026")).toEqual([1, 11, 21]);
    expect(found("2.2026")).toEqual([]);
    expect(found("2004")).toEqual([1, 11, 21]);
    expect(found("בדצמבר")).toEqual([1, 11, 21]);
  });
});

describe("shownGame", () => {
  it("is the one of two that fits the filters, else the first", () => {
    expect(shownGame(TWO)?.id).toBe(11);
    expect(shownGame(TWO, filters({ opponent: "2" }))?.id).toBe(12);
    expect(shownGame(TWO, filters({ season: "2004-05" }))?.id).toBe(11);
    expect(shownGame(CARD)).toBeNull();
  });
});

describe("the box's lists", () => {
  it("has the seasons newest first, and drops a season or club the branch does not have", () => {
    const seasons = seasonOptions(rows([OTHER, CARD]));
    expect(seasons.map((each) => each.value)).toEqual(["2005-06", "2004-05", "1999-00"]);
    const asked = filters({ season: "1950-51", opponent: "9" });
    expect(fitting(asked, seasons, list([]).clubs)).toMatchObject({
      season: null,
      opponent: null,
    });
  });
});
