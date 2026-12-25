import { describe, expect, it } from "vitest";
import type { PageList } from "./api/types";
import { pageExists, pageSetOf } from "./page-exists";

const LIST: PageList = {
  sports: [
    { sport: "football", seasons: ["1976-77", "1937"], games: [12, 40] },
    { sport: "basketball", seasons: ["1976-77"], games: [7] },
    { sport: "volleyball", seasons: [], games: [] },
  ],
  players: [500],
  songs: [9],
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
      "/players/500",
      "/songs/9",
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
      "/volleyball/seasons/1976-77",
      "/players/501",
      "/players/9", // a song's ID
      "/songs/500", // a player's ID
    ]) {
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
      "/football/seasons/1976-7",
      "/football/seasons/%E0%A4%A",
      "/players/x",
      "/songs/-1",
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

  it("is true for an address of no known kind: Next decides", () => {
    for (const path of ["/", "/nope", "/unavailable", "/football", "/football/games", "/a/b/c/d"]) {
      expect(exists(path), path).toBe(true);
    }
  });
});
