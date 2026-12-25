import { describe, expect, it } from "vitest";
import {
  choiceText,
  competitionKey,
  keepRows,
  matches,
  type Pickable,
  placeKey,
  toggleRow,
} from "./choice";

const LEAGUE = competitionKey(1);
const CUP = competitionKey(2);
const HOME = placeKey("home");
const AWAY = placeKey("away");

const game = (over: Partial<Pickable> = {}): Pickable => ({
  name: "ישן",
  competition: LEAGUE,
  place: HOME,
  ...over,
});

describe("toggleRow", () => {
  it("adds a row, and a second press lets it go", () => {
    expect(toggleRow([], LEAGUE)).toEqual([LEAGUE]);
    expect(toggleRow([LEAGUE], HOME)).toEqual([LEAGUE, HOME]);
    expect(toggleRow([LEAGUE, HOME], LEAGUE)).toEqual([HOME]);
  });
});

describe("matches", () => {
  it("shows every game when nothing is chosen", () => {
    expect(matches(game(), null, [])).toBe(true);
    expect(matches(game({ place: null }), null, [])).toBe(true);
  });

  it("filters by name, and a name leaves the others out", () => {
    expect(matches(game(), "ישן", [])).toBe(true);
    expect(matches(game(), "חדש", [])).toBe(false);
  });

  it("adds up rows of the same kind: league and cup are games of either", () => {
    const rows = [LEAGUE, CUP];
    expect(matches(game({ competition: LEAGUE }), null, rows)).toBe(true);
    expect(matches(game({ competition: CUP }), null, rows)).toBe(true);
    expect(matches(game({ competition: competitionKey(3) }), null, rows)).toBe(false);
    expect(matches(game({ place: HOME }), null, [HOME, AWAY])).toBe(true);
    expect(matches(game({ place: placeKey("neutral") }), null, [HOME, AWAY])).toBe(false);
  });

  it("narrows with the two kinds: league and home are the home league games", () => {
    const rows = [LEAGUE, HOME];
    expect(matches(game(), null, rows)).toBe(true);
    expect(matches(game({ place: AWAY }), null, rows)).toBe(false);
    expect(matches(game({ competition: CUP }), null, rows)).toBe(false);
  });

  it("leaves a game of unknown place out as soon as a place is chosen", () => {
    expect(matches(game({ place: null }), null, [HOME])).toBe(false);
    expect(matches(game({ place: null }), null, [LEAGUE])).toBe(true);
  });

  it("narrows the name with the rows", () => {
    expect(matches(game(), "ישן", [CUP])).toBe(false);
    expect(matches(game({ competition: CUP }), "ישן", [CUP])).toBe(true);
  });
});

describe("keepRows", () => {
  it("keeps the chosen rows the name has, in the order chosen, and drops the rest", () => {
    expect(keepRows([HOME, CUP, LEAGUE], [LEAGUE, HOME, AWAY])).toEqual([HOME, LEAGUE]);
    expect(keepRows([CUP], [LEAGUE])).toEqual([]);
  });
});

describe("choiceText", () => {
  it("names the chosen rows in the table's order", () => {
    const order = [
      { key: LEAGUE, label: "ליגת העל" },
      { key: CUP, label: "גביע המדינה" },
      { key: HOME, label: "בית" },
    ];
    expect(choiceText([HOME, LEAGUE], order)).toBe("ליגת העל, בית");
    expect(choiceText([], order)).toBe("");
  });
});
