import { describe, expect, it } from "vitest";
import type { OpponentRow } from "../api/types";
import { tileLook } from "../page-features";
import type { PortalAddress } from "../portal/address";
import { parsePortalAddress } from "../portal/filters";
import type { TileModel } from "../tile";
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
    places: ["home"],
    big_moments: [],
    decades: [2020],
    first_year: 2020,
    last_game: "2025-01-01",
    this_season: false,
    biggest_win: null,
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
    places: ["home", "away"],
    big_moments: ["final", "title"],
  }),
  club("באזל", [0, 4, 2], { country: "שווייץ", kinds: ["international"], decades: [2010] }),
  club("אשדוד", [2, 1, 1, 1], { kinds: ["other"], last_game: "2026-01-01" }),
  club("גלאזגו", [1, 0, 0], {
    country: "סקוטלנד",
    kinds: ["international"],
    places: ["neutral"],
    big_moments: ["final"],
    decades: [2000],
  }),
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
  opponentsModel({ ...parsePortalAddress({}), ...address }, LISTS, "scoreboard");
const names = (address: PortalAddress) => modelOf(address).tiles.map((tile) => tile.name);
const group = (address: PortalAddress, key: string) => {
  const { groups, more } = modelOf(address).panel;
  return [...groups, ...more].find((each) => each.key === key);
};
const queryOf = (href: string) => decodeURIComponent(href.replaceAll("+", " "));

describe("the filters", () => {
  it.each<[PortalAddress, string[]]>([
    [{}, ["הפועל", "באזל", "אשדוד", "גלאזגו"]],
    [{ when: "now" }, ["הפועל"]],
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
    [{ record: "unbeaten" }, ["גלאזגו"]],
    [{ when: 2020 }, ["הפועל", "אשדוד"]],
    [{ place: "away" }, ["הפועל"]],
    [{ place: "neutral" }, ["גלאזגו"]],
    [{ times: "once" }, ["גלאזגו"]],
    [{ times: "few" }, ["באזל", "אשדוד"]],
    [{ times: "many" }, []],
    [{ times: "most" }, ["הפועל"]],
    [{ big: "final" }, ["הפועל", "גלאזגו"]],
    [{ big: "title" }, ["הפועל"]],
    [{ q: 'הפו"על הישן' }, ["הפועל"]], // an old name, typed with a quote
    [{ kind: "international", record: "ahead" }, ["גלאזגו"]],
  ])("%j", (address, expected) => {
    expect(names(address)).toEqual(expected);
  });

  it("calls a club unbeaten only when a result is known", () => {
    const lists = {
      ...LISTS,
      football: { sport: "football" as const, opponents: [club("א", [0, 0, 0, 2])] },
    };
    const address = { ...parsePortalAddress({}), record: "unbeaten" as const };
    expect(opponentsModel(address, lists).tiles).toEqual([]);
  });

  it("does not know a country or a decade the branch does not have", () => {
    expect(names({ country: "ברזיל", when: 1950 })).toHaveLength(4);
    expect(modelOf({ country: "ברזיל" }).chips).toEqual([]);
  });

  it("offers no countries where most clubs have none", () => {
    expect(group({}, "country")).toBeDefined();
    expect(group({ sport: "basketball" }, "country")).toBeUndefined();
    expect(names({ sport: "basketball", country: "צרפת" })).toHaveLength(3);
  });
});

describe("the panel", () => {
  it("has four filters open and three under the fold, each once", () => {
    const { groups, more } = modelOf().panel;
    expect(groups.map((each) => each.label)).toEqual(["מתי", "מפעל", "מאזן", "מדינה"]);
    expect(more.map((each) => each.label)).toEqual(["איפה", "כמה פעמים", "רגעים גדולים"]);
  });

  it("starts the decades with the newest season, only where somebody played in it", () => {
    const first = (address: PortalAddress) => group(address, "when")?.options[0];
    expect(first({})).toMatchObject({ value: "now", label: "יריבות העונה", short: "העונה" });
    expect(first({ sport: "basketball" })).toMatchObject({ value: "2020" });
  });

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
      const decades = group(address, "when");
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
    const { panel, chips } = modelOf({ q: "פועל", kind: "league", when: "now", sort: "name" });
    expect(panel.on).toBe(2);
    expect(panel.clearHref).toBe("/opponents?sort=name#results");
    expect(chips.map((chip) => chip.label)).toEqual(['"פועל"', "יריבות העונה", "ליגה"]);
    expect(queryOf(chips[2]?.href ?? "")).toBe("/opponents?q=פועל&when=now&sort=name#results");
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

describe("the tiles", () => {
  const tilesOf = (address: PortalAddress = {}) => modelOf(address).tiles;
  const text = (words: TileModel["line"]) =>
    words.map((part) => (typeof part === "string" ? part : part.ltr)).join("");
  const boxes = (tile: TileModel | undefined) =>
    tile?.numbers.map(({ value, word }) => `${value} ${word}`);

  it("say the games, the country only abroad and the years, then wins, draws and losses", () => {
    const [first, second, third, last] = tilesOf();
    expect(text(first?.line ?? [])).toBe("238 משחקים · 1931–2026");
    expect(first?.line).toContainEqual({ ltr: "1931–2026" });
    expect(boxes(first)).toEqual(["100 ניצחונות", "69 תיקו", "69 הפסדים"]);
    expect(text(second?.line ?? [])).toBe("6 משחקים · שווייץ · 2020–2025");
    // a game with no known result is not a loss: it is said in the line
    expect(text(third?.line ?? [])).toContain("משחק אחד בלי תוצאה ידועה");
    expect(text(last?.line ?? [])).toMatch(/^משחק אחד · סקוטלנד · /);
    expect(boxes(last)).toEqual(["1 ניצחון", "0 תיקו", "0 הפסדים"]);
  });

  it("have a draws box outside football only when there was a draw", () => {
    const [many, one] = tilesOf({ sport: "basketball" });
    expect(boxes(many)).toEqual(["5 ניצחונות", "1 הפסד"]);
    expect(boxes(one)).toEqual(["1 ניצחון", "2 הפסדים"]);
    const drawn = { sport: "basketball" as const, opponents: [club("גלבוע", [1, 1, 1])] };
    const lists = { ...LISTS, basketball: drawn };
    const [tile] = opponentsModel(
      { ...parsePortalAddress({}), sport: "basketball" },
      lists,
      "scoreboard",
    ).tiles;
    expect(boxes(tile)).toEqual(["1 ניצחון", "1 תיקו", "1 הפסד"]);
  });

  it("end with the biggest win, none in volleyball, and say when there was no win", () => {
    const biggest_win = { score: { maccabi: 5, opponent: 0 }, played_on: "2023-02-01" };
    const won = club("הפועל", [1004, 0, 0], { biggest_win });
    const technical = club("אשדוד", [1, 0, 0]);
    const winless = club("באזל", [0, 0, 2]);
    const rows = [won, technical, winless];
    const factsOf = (sport: "football" | "volleyball") =>
      opponentsModel(
        { ...parsePortalAddress({}), sport },
        { ...LISTS, [sport]: { sport, opponents: rows } },
        "scoreboard",
      ).tiles.map((tile) => (tile.fact === null ? null : text(tile.fact)));
    expect(factsOf("football")).toEqual(["הניצחון הגדול: 5:0 (2023)", "עוד לא ניצחנו", null]);
    expect(factsOf("volleyball")).toEqual([null, "עוד לא ניצחנו", null]);
    const lists = { ...LISTS, football: { sport: "football" as const, opponents: rows } };
    const [first] = opponentsModel(parsePortalAddress({}), lists, "scoreboard").tiles;
    expect(first?.numbers[0]?.value).toBe("1,004");
  });
});

describe("the poster, when the file names it", () => {
  const posters = (lists: OpponentLists = LISTS) =>
    opponentsModel(parsePortalAddress({}), lists, "poster");

  it("has the games large, and the wins with their share under the name", () => {
    const model = posters();
    expect(model.look).toBe("poster");
    const [first, winless] = model.tiles;
    expect(first?.numbers).toEqual([{ value: "238", word: "משחקים" }]);
    expect(first?.line).toEqual(["100 ניצחונות, ", { ltr: "42%" }]);
    expect(winless?.line).toEqual(["עוד לא ניצחנו"]);
    expect(first?.fact).toBeNull();
  });

  it("leaves a game with no known result out of the share", () => {
    const lists = {
      ...LISTS,
      football: { sport: "football" as const, opponents: [club("א", [1, 0, 1, 2])] },
    };
    expect(posters(lists).tiles[0]?.line).toEqual(["ניצחון אחד, ", { ltr: "50%" }]);
  });

  it("takes the look of the file by itself", () => {
    expect(opponentsModel(parsePortalAddress({}), LISTS).look).toBe(tileLook("opponents"));
  });
});

describe("the list", () => {
  it("come thirty at a time", () => {
    const many = Array.from({ length: 65 }, (_, at) => club(`קבוצה ${at}`, [65 - at, 0, 0]));
    const lists = { ...LISTS, football: { sport: "football" as const, opponents: many } };
    const at = (show: number) => opponentsModel({ ...parsePortalAddress({}), show }, lists);
    expect(at(30).tiles).toHaveLength(30);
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
    const hrefs = modelOf({ q: "הפועל", when: 1930, sort: "last" }).branchHrefs;
    expect(queryOf(hrefs.basketball)).toBe(
      "/opponents?sport=basketball&q=הפועל&when=1930&sort=last#results",
    );
    expect(hrefs.volleyball).toBe("/opponents?sport=volleyball&sort=last#results");
    expect(modelOf({ kind: "international" }).branchHrefs.basketball).toBe(
      "/opponents?sport=basketball",
    );
  });
});
