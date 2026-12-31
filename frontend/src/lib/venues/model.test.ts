import { describe, expect, it } from "vitest";
import type { VenueRow } from "../api/types";
import type { PortalAddress } from "../portal/address";
import { parsePortalAddress } from "../portal/filters";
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
    opened: null,
    seats: null,
    places: [],
    home_seasons: 0,
    home_games: 0,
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
        opened: 1962,
        seats: 29400,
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
      place("המכביה", 223, { seats: 5000, places: ["home"], home_seasons: 16, home_games: 223 }),
      place("קרייסקאקי", 3, { city: "פיראוס", country: "יוון", places: ["away"], opened: 1895 }),
      place("טדי", 1, { city: "ירושלים", places: ["neutral"] }),
    ],
  },
  basketball: { sport: "basketball", venues: [place("אוסישקין", 2, { places: ["away"] })] },
  volleyball: { sport: "volleyball", venues: [] },
};

const modelOf = (address: PortalAddress = {}) =>
  venuesModel({ ...parsePortalAddress({}), ...address }, LISTS);
const names = (address: PortalAddress) => modelOf(address).cards.map((card) => card.name);

describe("the cards", () => {
  it("say the city, the country only abroad, and what is known of the place", () => {
    expect(modelOf().cards.map((card) => [card.place, card.details])).toEqual([
      ["תל אביב-יפו", "נפתח ב־1962 · 29,400 מקומות"],
      ["ישראל", null],
      [null, "5,000 מקומות"],
      ["פיראוס, יוון", "נפתח ב־1895"],
      ["ירושלים", null],
    ]);
  });

  it("lead to the place's page in the chosen branch, as the home tiles do", () => {
    const [first] = modelOf().cards;
    expect(first?.href).toMatch(/^\/football\/venues\/\d+$/);
    expect(modelOf().homes[0]?.href).toBe(first?.href);
    expect(modelOf({ sport: "basketball" }).cards[0]?.href).toMatch(/^\/basketball\/venues\//);
  });
});

describe("the places' own filter", () => {
  it.each<[PortalAddress, string[]]>([
    [{ place: "home" }, ["בלומפילד", "רמת גן", "המכביה"]],
    [{ place: "away" }, ["בלומפילד", "רמת גן", "קרייסקאקי"]],
    [{ place: "neutral" }, ["בלומפילד", "טדי"]],
    [{ place: "neutral", season: "now" }, ["בלומפילד"]],
  ])("%j", (address, expected) => {
    expect(names(address)).toEqual(expected);
  });

  it("is counted, and has its chip", () => {
    const group = modelOf({ place: "away" }).panel.groups.find((each) => each.key === "place");
    if (group?.look !== "options") throw new Error("no options");
    expect(group.options.map(({ label, count, current }) => [label, count, current])).toEqual([
      ["משחקי בית", "3", false],
      ["משחקי חוץ", "3", true],
      ["מגרש נייטרלי", "2", false],
    ]);
    expect(modelOf({ place: "away", season: "now" }).chips).toEqual([
      { key: "season", label: "שיחקנו שם העונה", href: "/venues?place=away#results" },
      { key: "place", label: "משחקי חוץ", href: "/venues?season=now#results" },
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
