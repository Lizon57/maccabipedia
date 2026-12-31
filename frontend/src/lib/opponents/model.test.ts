import { describe, expect, it } from "vitest";
import type { OpponentRow } from "../api/types";
import type { PortalAddress } from "../portal/address";
import { parsePortalAddress } from "../portal/filters";
import { type OpponentLists, opponentsModel } from "./model";

let id = 0;
type Changes = Partial<Omit<OpponentRow, "record">>;

/** A club by its wins, draws, losses and games with no known result. */
function club(name: string, [w, d, l, none = 0]: number[], changes: Changes = {}): OpponentRow {
  const [wins = 0, draws = 0, losses = 0] = [w, d, l];
  id += 1;
  return {
    id,
    name,
    search: name,
    country: "ישראל",
    record: {
      games: wins + draws + losses + none,
      wins,
      draws,
      losses,
      no_result: none,
      scored: 0,
      conceded: 0,
      clean_sheets: 0,
    },
    kinds: ["league"],
    decades: [2020],
    first_year: 2020,
    last_game: "2025-01-01",
    this_season: false,
    ...changes,
  };
}

const FOOTBALL = [
  club("הפועל", [100, 69, 69], {
    kinds: ["league", "cup", "other"],
    decades: [1930, 2020],
    first_year: 1931,
    last_game: "2026-10-29",
    this_season: true,
    search: "הפועל הפועל הישן",
  }),
  club("באזל", [0, 4, 2], { country: "שווייץ", kinds: ["international"], decades: [2010] }),
  club("אשדוד", [2, 1, 1, 1], { kinds: ["other"], last_game: "2026-01-01" }),
  club("גלאזגו", [1, 0, 0], { country: "סקוטלנד", kinds: ["international"], decades: [2000] }),
];
const LISTS: OpponentLists = {
  football: { sport: "football", opponents: FOOTBALL },
  basketball: {
    sport: "basketball",
    opponents: [
      club("הפועל", [5, 0, 1], { country: null, decades: [1930] }),
      club("ריאל", [1, 0, 2], { country: null }),
      club("פריז", [1, 0, 0], { country: "צרפת" }),
    ],
  },
  volleyball: { sport: "volleyball", opponents: [] },
};

const modelOf = (address: PortalAddress = {}) =>
  opponentsModel({ ...parsePortalAddress({}), ...address }, LISTS);
const names = (address: PortalAddress) => modelOf(address).cards.map((card) => card.name);
const group = (address: PortalAddress, key: string) =>
  modelOf(address).panel.groups.find((each) => each.key === key);
const queryOf = (href: string) => decodeURIComponent(href.replaceAll("+", " "));

describe("the filters", () => {
  it.each<[PortalAddress, string[]]>([
    [{}, ["הפועל", "באזל", "אשדוד", "גלאזגו"]],
    [{ season: "now" }, ["הפועל"]],
    [{ kind: "league" }, ["הפועל"]],
    [{ kind: "cups" }, ["הפועל", "אשדוד"]], // the Toto cup and the super cup too
    [{ kind: "international" }, ["באזל", "גלאזגו"]],
    [{ country: "ישראל" }, ["הפועל", "אשדוד"]],
    [{ country: "abroad" }, ["באזל", "גלאזגו"]],
    [{ country: "סקוטלנד" }, ["גלאזגו"]],
    [{ record: "ahead" }, ["הפועל", "אשדוד", "גלאזגו"]],
    [{ record: "behind" }, ["באזל"]],
    [{ record: "even" }, []],
    [{ record: "winless" }, ["באזל"]],
    [{ decade: 2020 }, ["הפועל", "אשדוד"]],
    [{ q: 'הפו"על הישן' }, ["הפועל"]], // an old name, typed with a quote
    [{ kind: "international", record: "ahead" }, ["גלאזגו"]],
  ])("%j", (address, expected) => {
    expect(names(address)).toEqual(expected);
  });

  it("does not know the filter of a portal of places", () => {
    expect(names({ place: "home" })).toHaveLength(4);
    expect(group({}, "place")).toBeUndefined();
    expect(modelOf({ place: "home" }).chips).toEqual([]);
  });

  it("does not know a country or a decade the branch does not have", () => {
    expect(names({ country: "ברזיל", decade: 1950 })).toHaveLength(4);
    expect(modelOf({ country: "ברזיל" }).chips).toEqual([]);
  });

  it("offers no countries where most clubs have none", () => {
    expect(group({}, "country")).toBeDefined();
    expect(group({ sport: "basketball" }, "country")).toBeUndefined();
    expect(names({ sport: "basketball", country: "צרפת" })).toHaveLength(3);
  });
});

describe("the panel", () => {
  it("counts what each option would leave under the other filters", () => {
    const kinds = group({ record: "ahead" }, "kind");
    expect(kinds?.options.map((each) => "count" in each && [each.label, each.count])).toEqual([
      ["ליגה", "1"],
      ["גביעים", "2"],
      ["בינלאומי", "1"],
    ]);
  });

  it("keeps the other filters in an option, and lets go of the chosen one", () => {
    const kinds = group({ kind: "cups", country: "ישראל", show: 90 }, "kind");
    if (kinds?.look !== "options") throw new Error("no options");
    expect(kinds.options.map((each) => [each.current, queryOf(each.href)])).toEqual([
      [false, "/opponents?kind=league&country=ישראל#results"],
      [true, "/opponents?country=ישראל#results"],
      [false, "/opponents?kind=international&country=ישראל#results"],
    ]);
    // nothing Israeli is international: drawn, not pressed
    expect(kinds.options.map((each) => each.empty)).toEqual([false, false, true]);
  });

  it("draws every decade's tile, and lists only the countries that leave something", () => {
    const tiles = (address: PortalAddress) => {
      const decades = group(address, "decade");
      if (decades?.look !== "tiles") throw new Error("no tiles");
      return decades.options;
    };
    const international = tiles({ kind: "international" });
    expect(international.filter((each) => !each.empty).map((each) => each.value)).toEqual([
      "2010",
      "2000",
    ]);
    expect(international.length).toBeGreaterThan(2);
    const listed = (address: PortalAddress) =>
      group(address, "country")?.options.map((each) => [each.value, each.count]);
    expect(listed({ kind: "league" })?.every(([, count]) => count !== "0")).toBe(true);
    expect(listed({ kind: "international", country: "ישראל" })).toContainEqual(["ישראל", "0"]);
  });

  it("counts the filters without the search and the order, which clearing keeps", () => {
    const { panel, chips } = modelOf({ q: "פועל", kind: "league", season: "now", sort: "name" });
    expect(panel.on).toBe(2);
    expect(panel.clearHref).toBe("/opponents?sort=name#results");
    expect(chips.map((chip) => chip.label)).toEqual(['"פועל"', "יריבות העונה", "ליגה"]);
    expect(queryOf(chips[2]?.href ?? "")).toBe("/opponents?q=פועל&season=now&sort=name#results");
    expect(modelOf({ sort: "name" }).panel.clearHref).toBeNull();
  });
});

describe("the order", () => {
  it.each([
    ["name", ["אשדוד", "באזל", "גלאזגו", "הפועל"]],
    ["last", ["הפועל", "אשדוד", "באזל", "גלאזגו"]],
    // five known results at least: 100 of 238, then 0 of 6; the others after them, by games
    ["percent", ["הפועל", "באזל", "אשדוד", "גלאזגו"]],
  ] as const)("%s", (sort, expected) => {
    expect(names({ sort })).toEqual(expected);
  });
});

describe("the cards", () => {
  it("say the games, the years and the record, a draw only when there was one", () => {
    const [first, , third, last] = modelOf().cards;
    expect(first).toMatchObject({
      games: "238",
      years: { text: "1931–2026" },
      place: "ישראל",
      details: null,
      record: ["100 ניצחונות", "69 תיקו", "69 הפסדים"],
      unknown: 0,
    });
    expect(third?.unknown).toBe(1);
    expect(last).toMatchObject({
      games: "1",
      gamesWord: "משחק",
      record: ["ניצחון אחד", "0 הפסדים"],
      parts: [{ key: "win", grow: 1 }],
    });
    expect(modelOf({ country: "סקוטלנד" })).toMatchObject({ draws: false, unknown: false });
  });

  it("come thirty at a time", () => {
    const many = Array.from({ length: 65 }, (_, at) => club(`קבוצה ${at}`, [65 - at, 0, 0]));
    const lists = { ...LISTS, football: { sport: "football" as const, opponents: many } };
    const at = (show: number) => opponentsModel({ ...parsePortalAddress({}), show }, lists);
    expect(at(30).cards).toHaveLength(30);
    expect(at(30).more).toEqual({
      href: "/opponents?show=60#results",
      focusId: many[30]?.id,
      left: "35",
    });
    expect(at(90).more).toBeNull();
  });
});

describe("the branches", () => {
  it("each have a slide, the open one first; none with no club", () => {
    const { slides } = modelOf({ sport: "basketball" });
    expect(slides.map((slide) => slide.title)).toEqual(["3 יריבות בכדורסל", "4 יריבות בכדורגל"]);
    expect(slides[1]).toMatchObject({
      text: "הכי הרבה פגשנו את הפועל: 238 משחקים, 100 ניצחונות.",
      href: "/opponents#results",
    });
  });

  it("take the filters along where they leave something, the order always", () => {
    const hrefs = modelOf({ q: "הפועל", decade: 1930, sort: "last" }).branchHrefs;
    expect(queryOf(hrefs.basketball)).toBe(
      "/opponents?sport=basketball&q=הפועל&decade=1930&sort=last#results",
    );
    expect(hrefs.volleyball).toBe("/opponents?sport=volleyball&sort=last#results");
    expect(modelOf({ kind: "international" }).branchHrefs.basketball).toBe(
      "/opponents?sport=basketball",
    );
  });
});
