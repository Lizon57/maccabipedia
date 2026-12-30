import { describe, expect, it } from "vitest";
import { gamesSearchPath } from "./address";
import {
  apiQuery,
  changedGames,
  choicesAddress,
  emptyFilters,
  parseGamesAddress,
  withoutNamed,
} from "./filters";

const FULL = {
  sport: "basketball",
  opponent: "528",
  competition: "3",
  stage: "final",
  place: "away",
  result: "win",
  season: "1976-77",
  venue: "5",
  coach: "9",
  margin: "huge",
  official: "all",
  sort: "old",
  show: "60",
};

describe("the address of the game search", () => {
  it("leaves out what is at its default", () => {
    expect(gamesSearchPath()).toBe("/games");
    expect(gamesSearchPath(emptyFilters())).toBe("/games");
    expect(gamesSearchPath({ sport: "volleyball", opponent: "632", show: 30 })).toBe(
      "/games?sport=volleyball&opponent=632",
    );
  });

  it("reads back what it writes", () => {
    const filters = parseGamesAddress(FULL);
    const read = Object.fromEntries(
      new URL(gamesSearchPath(filters), "http://x.invalid").searchParams,
    );
    expect(parseGamesAddress(read)).toEqual(filters);
    expect(filters).toMatchObject({ opponent: "528", margin: "huge", show: 60, sort: "old" });
  });

  it("takes a value the API would refuse as if it was not there", () => {
    const bad = {
      sport: "handball",
      opponent: "0",
      competition: "1.5",
      kind: "friendly",
      stage: "eighth",
      place: "moon",
      result: "walkover",
      season: "77",
      decade: "1995",
      venue: "-1",
      coach: "abc",
      margin: "wide",
      official: "yes",
      sort: "new",
      show: "45",
    };
    expect(parseGamesAddress(bad)).toEqual(emptyFilters());
    expect(parseGamesAddress({ opponent: ["595", "596"], show: "330" })).toEqual(emptyFilters());
    expect(parseGamesAddress({ sport: "volleyball", margin: "huge" }).margin).toBe("");
  });

  it("keeps the narrower of two that ask the same", () => {
    const both = parseGamesAddress({
      competition: "3",
      kind: "cup",
      season: "1976-77",
      decade: "1970",
    });
    expect(both).toMatchObject({ competition: "3", kind: "", season: "1976-77", decade: "" });
  });
});

describe("a change of the filters", () => {
  const chosen = parseGamesAddress({ ...FULL, show: "90" });

  it("shows the cards from the start", () => {
    expect(changedGames(chosen, { result: "loss" }).show).toBe(30);
    expect(changedGames(chosen, { show: 120 }).show).toBe(120);
  });

  it("lets go of the sibling", () => {
    expect(changedGames(chosen, { kind: "cup" })).toMatchObject({ kind: "cup", competition: "" });
    expect(changedGames(chosen, { decade: "1990" })).toMatchObject({ decade: "1990", season: "" });
    const decade = { ...emptyFilters(), decade: "1990" };
    expect(changedGames(decade, { season: "1990-91" })).toMatchObject({ decade: "" });
  });

  it("drops the named filters with another branch, and a margin it never had", () => {
    expect(changedGames(chosen, { sport: "volleyball" })).toMatchObject({
      sport: "volleyball",
      opponent: "",
      competition: "",
      season: "",
      venue: "",
      coach: "",
      stage: "final",
      place: "away",
      result: "win",
      margin: "",
      official: "all",
    });
  });
});

describe("what the API is asked", () => {
  it("always has a limit, so no answer is kept", () => {
    expect(apiQuery(emptyFilters())).toBe("limit=30");
    expect(apiQuery(parseGamesAddress({ opponent: "595", show: "60" }))).toBe(
      "opponent=595&limit=60",
    );
    expect(apiQuery(withoutNamed(parseGamesAddress({ opponent: "595", result: "win" })))).toBe(
      "result=win&limit=30",
    );
  });

  it("asks a long list without its own value, its sibling, the order or the cards", () => {
    const filters = parseGamesAddress({
      competition: "3",
      decade: "1970",
      result: "win",
      sort: "old",
      show: "90",
    });
    expect(choicesAddress(filters, "season")).toBe(
      "/api/sports/football/games/choices/season?competition=3&result=win&limit=30",
    );
    expect(choicesAddress({ ...filters, competition: "", kind: "cup" }, "competition")).toBe(
      "/api/sports/football/games/choices/competition?result=win&decade=1970&limit=30",
    );
  });
});
