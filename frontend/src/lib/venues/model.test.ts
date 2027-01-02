import { describe, expect, it } from "vitest";
import type { VenueRow } from "../api/types";
import { tileLook } from "../page-features";
import type { PortalAddress } from "../portal/address";
import { parsePortalAddress } from "../portal/filters";
import type { TileModel } from "../tile";
import { type VenueLists, venuesModel } from "./model";

let id = 0;

function place(name: string, wins: number, changes: Partial<VenueRow> = {}): VenueRow {
  id += 1;
  return {
    id,
    name,
    search: name,
    country: null,
    record: {
      games: wins,
      wins,
      draws: 0,
      losses: 0,
      no_result: 0,
      scored: 0,
      conceded: 0,
      clean_sheets: 0,
    },
    kinds: ["league"],
    decades: [2020],
    first_year: 2019,
    last_game: "2025-01-01",
    this_season: false,
    city: null,
    big_moments: [],
    places: [],
    home_seasons: 0,
    home_games: 0,
    biggest_win: null,
    ...changes,
  };
}

const LISTS: VenueLists = {
  football: {
    sport: "football",
    venues: [
      place("בלומפילד", 1064, {
        city: "תל אביב-יפו",
        country: "ישראל",
        places: ["home", "away", "neutral"],
        home_seasons: 42,
        home_games: 1012,
        this_season: true,
      }),
      place("רמת גן", 362, {
        country: "ישראל",
        places: ["home", "away"],
        home_seasons: 12,
        home_games: 1,
      }),
      place("המכביה", 223, { places: ["home"], home_seasons: 16, home_games: 223 }),
      place("קרייסקאקי", 3, { city: "פיראוס", country: "יוון", places: ["away"] }),
      place("טדי", 1, { city: "ירושלים", places: ["neutral"] }),
    ],
  },
  basketball: { sport: "basketball", venues: [place("אוסישקין", 2, { places: ["away"] })] },
  volleyball: { sport: "volleyball", venues: [] },
};

const modelOf = (address: PortalAddress = {}) =>
  venuesModel({ ...parsePortalAddress({}), ...address }, LISTS, "scoreboard");
const names = (address: PortalAddress) => modelOf(address).tiles.map((tile) => tile.name);

describe("the tiles", () => {
  const text = (words: TileModel["line"]) =>
    words.map((part) => (typeof part === "string" ? part : part.ltr)).join("");

  it("say the games, the city, the country only abroad, and the years", () => {
    expect(modelOf().tiles.map((tile) => text(tile.line))).toEqual([
      "1,064 משחקים · תל אביב-יפו · 2019–2025",
      "362 משחקים · ישראל · 2019–2025",
      "223 משחקים · 2019–2025",
      "3 משחקים · פיראוס, יוון · 2019–2025",
      "משחק אחד · ירושלים · 2019–2025",
    ]);
  });

  it("turn into posters when the look says so", () => {
    const model = venuesModel(parsePortalAddress({}), LISTS, "poster");
    expect(model.look).toBe("poster");
    expect(model.tiles[0]?.numbers).toEqual([{ value: "1,064", word: "משחקים" }]);
    expect(model.tiles[0]?.line).toEqual(["1,064 ניצחונות, ", { ltr: "100%" }]);
    // with no look named, the file's
    expect(venuesModel(parsePortalAddress({}), LISTS).look).toBe(tileLook("venues"));
  });

  it("lead to the place's page in the chosen branch, as the home tiles do", () => {
    const [first] = modelOf().tiles;
    expect(first?.href).toMatch(/^\/football\/venues\/\d+$/);
    expect(modelOf().homes[0]?.href).toBe(first?.href);
    expect(modelOf({ sport: "basketball" }).tiles[0]?.href).toMatch(/^\/basketball\/venues\//);
  });
});

describe("the filter of what was played there", () => {
  it.each<[PortalAddress, string[]]>([
    [{ place: "home" }, ["בלומפילד", "רמת גן", "המכביה"]],
    [{ place: "away" }, ["בלומפילד", "רמת גן", "קרייסקאקי"]],
    [{ place: "neutral" }, ["בלומפילד", "טדי"]],
    [{ place: "neutral", when: "now" }, ["בלומפילד"]],
  ])("%j", (address, expected) => {
    expect(names(address)).toEqual(expected);
  });

  it("is counted, and has its chip", () => {
    const group = modelOf({ place: "away" }).panel.more.find((each) => each.key === "place");
    if (group?.look !== "options") throw new Error("no options");
    expect(group.options.map(({ label, count, current }) => [label, count, current])).toEqual([
      ["משחקי בית", "3", false],
      ["משחקי חוץ", "3", true],
      ["מגרש נייטרלי", "2", false],
    ]);
    expect(modelOf({ place: "away", when: "now" }).chips).toEqual([
      { key: "when", label: "שיחקנו שם העונה", href: "/venues?place=away#results" },
      { key: "place", label: "משחקי חוץ", href: "/venues?when=now#results" },
    ]);
  });
});

describe("Maccabi's homes", () => {
  it("are the places of a whole season, most home games first, whatever is chosen", () => {
    const { homes } = modelOf({ place: "away" });
    expect(homes.map(({ name, games }) => [name, games])).toEqual([
      ["בלומפילד", "1,012 משחקי בית"],
      ["המכביה", "223 משחקי בית"],
      ["רמת גן", "משחק בית אחד"],
    ]);
  });

  it("are none where no place was one", () => {
    expect(modelOf({ sport: "basketball" }).homes).toEqual([]);
  });
});

describe("the banner", () => {
  it("says where most games were", () => {
    expect(modelOf().slides[0]).toMatchObject({
      title: "5 מתקנים בכדורגל",
      text: "הכי הרבה שיחקנו בבלומפילד: 1,064 משחקים, 1,064 ניצחונות.",
      button: "כל המתקנים בכדורגל",
      href: "/venues#results",
    });
  });
});
