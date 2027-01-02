import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ALL } from "../../e2e/targets";
import { PAGES } from "../../scripts/page-limits.mjs";
import { CAP_KB } from "../../scripts/page-weight.mjs";
import {
  BUILT,
  competitionHref,
  links,
  opponentHref,
  type PageKind,
  paths,
  playerHref,
} from "./routes";

describe("paths", () => {
  it("gives every page type its path shape", () => {
    expect(paths.home()).toBe("/");
    expect(paths.game("football", 42)).toBe("/football/games/42");
    expect(paths.season("basketball", "1976-77")).toBe("/basketball/seasons/1976-77");
    expect(paths.gamesSearch({ sport: "volleyball" })).toBe("/games?sport=volleyball");
    expect(paths.opponent("football", 7)).toBe("/football/opponents/7");
    expect(paths.sportsSeasons()).toBe("/seasons");
    expect(paths.sport("football")).toBe("/football");
    expect(paths.competition("football", 3)).toBe("/football/competitions/3");
    expect(paths.player(9)).toBe("/players/9");
    expect(paths.song(9)).toBe("/songs/9");
    expect(paths.songs()).toBe("/songs");
    expect(paths.titles()).toBe("/titles");
    expect(paths.cabinet("basketball")).toBe("/basketball/titles");
  });

  it("gives the posters portal the tickets' kind of address (T193)", () => {
    expect(paths.posters()).toBe("/posters");
    expect(paths.posters({ sport: "basketball" })).toBe("/posters?sport=basketball");
    expect(paths.posters({ sport: "football", opponent: 7 })).toBe("/posters?opponent=7#results");
  });

  it("opens the tickets portal at its results, and at its shelves for a branch alone (T183)", () => {
    expect(paths.tickets()).toBe("/tickets");
    expect(paths.tickets({ sport: "football" })).toBe("/tickets");
    expect(paths.tickets({ sport: "basketball" })).toBe("/tickets?sport=basketball");
    expect(paths.tickets({ sport: "football", season: "2004-05" })).toBe(
      "/tickets?season=2004-05#results",
    );
    expect(paths.tickets({ sport: "volleyball", opponent: 7, kind: "card" })).toBe(
      "/tickets?sport=volleyball&opponent=7&kind=card#results",
    );
  });

  it("opens the songs portal at its results when something is chosen", () => {
    expect(paths.songs({ kind: "stands", sport: "basketball" })).toBe(
      "/songs?kind=stands&sport=basketball#results",
    );
    expect(paths.songs({ q: "זוהר ארגוב" })).toBe(
      `/songs?q=${encodeURIComponent("זוהר ארגוב").replace(/%20/g, "+")}#results`,
    );
    expect(paths.songs({ kind: null, q: "  " })).toBe("/songs");
  });

  it("gives the players portal a tab's address plain and a filtered one at its results", () => {
    expect(paths.players()).toBe("/players");
    expect(paths.players({ sport: "basketball", tab: "leaders" })).toBe(
      "/players?sport=basketball&tab=leaders",
    );
    expect(paths.players({ tab: "all", sort: "name" })).toBe("/players?tab=all&sort=name#results");
  });

  it("gives the seasons portal a branch's and a decade's address (T09)", () => {
    expect(paths.sportsSeasons({ sport: "football", decade: null })).toBe("/seasons");
    expect(paths.sportsSeasons({ sport: "basketball", decade: 1990 })).toBe(
      "/seasons?sport=basketball&decade=1990",
    );
  });

  it("gives the opponents portal a branch's and a filter's address, which opens at the list (T58)", () => {
    expect(paths.opponents({ sport: "football", sort: "games" })).toBe("/opponents");
    expect(paths.opponents({ sport: "volleyball" })).toBe("/opponents?sport=volleyball");
    expect(paths.opponents({ country: "יוון", show: 60 })).toBe(
      `/opponents?country=${encodeURIComponent("יוון")}&show=60#results`,
    );
  });

  it("gives the competitions list an address per branch (T134)", () => {
    expect(paths.competitions()).toBe("/competitions");
    expect(paths.competitions({ sport: "volleyball" })).toBe("/competitions?sport=volleyball");
    expect(competitionHref("basketball", 6)).toBe("/basketball/competitions/6");
    expect(competitionHref("basketball", null)).toBeNull();
  });

  it("gives the venues portal its address in the same way (T146)", () => {
    expect(paths.venues({ sport: "basketball" })).toBe("/venues?sport=basketball");
    expect(paths.venues({ place: "home" })).toBe("/venues?place=home#results");
  });

  it("encodes each segment", () => {
    expect(paths.season("football", "a/b c")).toBe("/football/seasons/a%2Fb%20c");
  });
});

/** An address of each kind. */
const LINK: Record<PageKind, string | null> = {
  home: links.home(),
  game: links.game("football", 1),
  season: links.season("football", "1976-77"),
  gamesSearch: links.gamesSearch(),
  opponent: links.opponent("football", 1),
  opponents: links.opponents(),
  venue: links.venue("football", 1),
  venues: links.venues(),
  competitions: links.competitions(),
  sportsSeasons: links.sportsSeasons(),
  sport: links.sport("football"),
  competition: links.competition("football", 1),
  coach: links.coach(1),
  player: links.player(1),
  players: links.players(),
  song: links.song(1),
  songs: links.songs(),
  tickets: links.tickets(),
  posters: links.posters(),
  library: links.library(),
  libraryItem: links.libraryItem(1),
  titles: links.titles(),
  cabinet: links.cabinet("football"),
};

// The checks read one list of pages, `e2e/targets.ts`; the limits are numbers and stand beside it.
// What keeps them whole is the route folders.
describe("the page folders of src/app", () => {
  const app = path.join(import.meta.dirname, "..", "app");
  const folders = readdirSync(app, { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file.endsWith("page.tsx") && file !== "unavailable/page.tsx")
    .map((file) => `/${file.replace(/\/?page\.tsx$/, "").replace(/\/?\(\w+\)/, "")}`);
  /** The folders that answer an address: its own, not one with a blank in place of its word. */
  const folderOf = (address: string) => {
    const { pathname } = new URL(address, "http://x");
    const fits = (folder: string) =>
      new RegExp(`^${folder.replace(/\[\w+\]/g, "[^/]+")}$`).test(pathname);
    return folders.filter(fits).sort((a, b) => a.split("[").length - b.split("[").length)[0];
  };
  const built = (Object.keys(BUILT) as PageKind[]).filter((kind) => BUILT[kind]).sort();

  it("are the built pages of the table", () => {
    expect(built.map((kind) => folderOf(LINK[kind] ?? "")).sort()).toEqual([...folders].sort());
  });

  it("are each opened by the browser tests, with a cap on its weight", () => {
    expect([...new Set(ALL.map((target) => target.page))].sort()).toEqual(built);
    expect(Object.keys(CAP_KB).sort()).toEqual(["everyPage", ...built].sort());
  });

  it("are each in the speed check", () => {
    expect([...new Set(PAGES.map((page) => folderOf(page.path)))].sort()).toEqual(
      [...folders].sort(),
    );
  });
});

describe("links", () => {
  it("is null exactly when the page is not built", () => {
    for (const kind of Object.keys(BUILT) as PageKind[]) {
      expect(LINK[kind] === null, kind).toBe(!BUILT[kind]);
    }
  });

  it("links the built pages with the same path as paths", () => {
    expect(links.home()).toBe("/");
    expect(links.game("football", 5)).toBe(paths.game("football", 5));
  });

  it("links the season and opponent pages, and has the search and reserved pages unbuilt", () => {
    expect(links.season("football", "1976-77")).toBe("/football/seasons/1976-77");
    expect(links.opponent("football", 7)).toBe("/football/opponents/7");
    expect(links.sport("football")).toBeNull();
    expect(links.competition("football", 1)).toBe("/football/competitions/1");
  });
});

describe("playerHref", () => {
  it("is null for a person with no page, whatever the switch says", () => {
    expect(playerHref({ id: 9, has_page: false })).toBeNull();
  });
  it("follows the switch for a person with a page", () => {
    expect(playerHref({ id: 9, has_page: true })).toBe(links.player(9));
    expect(playerHref({ id: 9, has_page: true }) === null).toBe(!BUILT.player);
  });
});

describe("opponentHref", () => {
  it("is the club's page, or null for a club with none and for the unknown club", () => {
    expect(opponentHref("football", { id: 7, name: "הפועל חיפה" })).toBe("/football/opponents/7");
    expect(opponentHref("football", { id: 7, name: "הפועל חיפה" }, false)).toBeNull();
    expect(opponentHref("football", { id: 8, name: "לא ידוע" })).toBeNull();
  });
});
