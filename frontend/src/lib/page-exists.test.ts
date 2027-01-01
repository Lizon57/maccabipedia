import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PageList } from "./api/types";
import { pageExists, pageSetOf } from "./page-exists";

const LIST: PageList = {
  sports: [
    {
      sport: "football",
      seasons: ["1976-77", "1937"],
      games: [12, 40],
      opponents: [31],
      venues: [55],
      competitions: [12],
    },
    {
      sport: "basketball",
      seasons: ["1976-77"],
      games: [7],
      opponents: [],
      venues: [],
      competitions: [],
    },
    { sport: "volleyball", seasons: [], games: [], opponents: [], venues: [], competitions: [] },
  ],
  players: [500],
  coaches: [600],
  songs: [9],
  library: [700],
};
const pages = pageSetOf(LIST, "v1");
const exists = (path: string) => pageExists(path, pages);

describe("pageExists", () => {
  it("is true for each page the list names, a trailing slash too", () => {
    for (const path of [
      "/football/games/12",
      "/football/games/40/",
      "/basketball/games/7",
      "/football/seasons/1976-77",
      "/football/seasons/1937",
      "/basketball/seasons/1976-77",
      "/football/opponents/31",
      "/football/opponents/31/",
      "/players/500",
      "/coaches/600",
      "/songs/9",
      "/library",
      "/library/700",
    ]) {
      expect(exists(path), path).toBe(true);
    }
  });

  it("is false for a page kind whose page the data lacks", () => {
    for (const path of [
      "/football/games/13",
      "/football/games/7", // another sport's game
      "/basketball/games/12",
      "/football/seasons/1999-00",
      "/football/opponents/32", // no such club
      "/basketball/opponents/31", // another sport's club
      "/volleyball/opponents/31",
      "/volleyball/seasons/1976-77",
      "/players/501",
      "/players/9", // a song's ID
      "/songs/500", // a player's ID
      "/library/9", // a song's ID
      "/football/venues/31", // an opponent's ID
      "/basketball/venues/55", // another sport's venue
      "/basketball/competitions/12", // another sport's competition
      "/football/competitions/13", // no such competition
      "/football/competitions/012",
      "/football/venues/055",
    ]) {
      expect(exists(path), path).toBe(false);
    }
  });

  it("has a random page of each kind and branch, and of nothing else", () => {
    expect(exists("/random/game/basketball")).toBe(true);
    expect(exists("/random/venue/football")).toBe(true);
    for (const path of ["/random/coach/football", "/random/game/cricket"]) {
      expect(exists(path), path).toBe(false);
    }
  });

  it("is false for a malformed sport, ID or slug", () => {
    for (const path of [
      "/football/games/abc",
      "/football/games/012",
      "/football/games/1.5",
      "/football/games/99999999999999999999",
      "/cricket/games/1",
      "/cricket/seasons/1976-77",
      "/cricket/opponents/31",
      "/football/opponents/abc",
      "/football/opponents/031",
      "/football/opponents/-1",
      "/football/seasons/1976-7",
      "/football/seasons/%E0%A4%A",
      "/players/x",
      "/songs/-1",
      "/library/x",
      "/football/games/%31%32x",
    ]) {
      expect(exists(path), path).toBe(false);
    }
  });

  it("reads an encoded ID as the page would", () => {
    expect(exists("/football/games/%31%32")).toBe(true);
  });

  it("knows only what is malformed when there is no list", () => {
    const none = (path: string) => pageExists(path, null);
    for (const path of [
      "/football/games/13",
      "/football/seasons/1999-00",
      "/football/opponents/999",
      "/players/501",
      "/songs/1",
      "/",
    ]) {
      expect(none(path), path).toBe(true);
    }
    for (const path of [
      "/football/games/abc",
      "/cricket/games/1",
      "/football/seasons/x",
      "/players/x",
    ]) {
      expect(none(path), path).toBe(false);
    }
  });

  it("is true for the cabinet of every sport and false for any other (T75)", () => {
    for (const sport of ["football", "basketball", "volleyball"]) {
      expect(exists(`/${sport}/titles`), sport).toBe(true);
      expect(exists(`/${sport}/titles/`), sport).toBe(true);
    }
    for (const path of ["/handball/titles", "/tennis/titles", "/%E0%A4%A/titles"]) {
      expect(exists(path), path).toBe(false);
    }
    expect(exists("/titles")).toBe(true);
  });

  it("is true for an address of no known kind: Next decides", () => {
    for (const path of ["/", "/nope", "/unavailable", "/football", "/football/games", "/a/b/c/d"]) {
      expect(exists(path), path).toBe(true);
    }
  });
});

// The guard of the gate: a page route with a `[param]` must have its rule in `pageExists`, or its
// unknown IDs would render the page instead of the gate's 404 (T18). A new `[param]` fails here.
describe("every dynamic route has a rule in pageExists", () => {
  // Per param: a value the list holds, one it does not, and a malformed one. `unknown` of the
  // sport is a sport whose pages the games or seasons beside it do not belong to.
  const VALUES: Record<string, { held: string; unknown: string; malformed: string }> = {
    sport: { held: "football", unknown: "volleyball", malformed: "tennis" },
    gameId: { held: "12", unknown: "13", malformed: "abc" },
    season: { held: "1976-77", unknown: "1999-00", malformed: "x" },
    opponentId: { held: "31", unknown: "32", malformed: "abc" },
    venueId: { held: "55", unknown: "56", malformed: "abc" },
    competitionId: { held: "12", unknown: "13", malformed: "abc" },
    playerId: { held: "500", unknown: "501", malformed: "abc" },
    coachId: { held: "600", unknown: "601", malformed: "abc" },
    songId: { held: "9", unknown: "10", malformed: "abc" },
    itemId: { held: "700", unknown: "701", malformed: "abc" },
  };

  const root = path.join(import.meta.dirname, "..", "app");
  const routes = (readdirSync(root, { recursive: true, encoding: "utf8" }) as string[])
    .map((file) => file.split(path.sep))
    .filter((parts) => parts.at(-1) === "page.tsx" && parts.some((part) => part.startsWith("[")))
    .map((parts) => parts.slice(0, -1));

  it("finds the dynamic routes", () => {
    expect(routes.length).toBeGreaterThanOrEqual(4);
  });

  for (const route of routes) {
    it(`/${route.join("/")}`, () => {
      const params = route.filter((part) => part.startsWith("[")).map((part) => part.slice(1, -1));
      for (const param of params) {
        expect(
          VALUES[param],
          `route param [${param}] has no values: add its held, unknown and malformed value here, and its rule to pageExists`,
        ).toBeDefined();
      }
      const address = (pick: (param: string) => string, only?: string) =>
        "/" +
        route
          .map((part) => {
            if (!part.startsWith("[")) return part;
            const param = part.slice(1, -1);
            return param === only || only === undefined ? pick(param) : VALUES[param]?.held;
          })
          .join("/");
      const value = (kind: "held" | "unknown" | "malformed") => (param: string) =>
        VALUES[param]?.[kind] ?? "";
      expect(exists(address(value("held"))), "all held").toBe(true);
      for (const param of params) {
        for (const kind of ["unknown", "malformed"] as const) {
          // Every sport has a cabinet: `/<sport>/titles` has no data a sport can lack (T75).
          if (kind === "unknown" && route.at(-1) === "titles") continue;
          expect(
            exists(address(value(kind), param)),
            `${param} ${kind}: ${address(value(kind), param)}`,
          ).toBe(false);
        }
      }
    });
  }
});
