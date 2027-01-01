import { describe, expect, it } from "vitest";
import { links } from "../routes";
import { seasonModel } from "./model";
import { seasonWith } from "./squad.fixtures";

const tickets = { poster: 0, ticket: 2, program: 0, scarf: 0, season_card: 0 };
const game = {
  id: 1,
  played_on: "2021-09-01",
  kickoff: null,
  venue: null,
  competition: { id: 1, name: "ליגה", official: false, kind: "league" as const },
  opponent: { id: 7, name: "הפועל תל אביב" },
  home_away: "home" as const,
  score: null,
  result: null,
  fixture: null,
  awarded: null,
  penalties: null,
  title: null,
};

describe("seasonModel outside articles", () => {
  it("are in the contents only when the season has some", () => {
    const data = seasonWith("basketball", {});
    const ids = (model: ReturnType<typeof seasonModel>) => model.toc?.map((part) => part.id);
    expect(ids(seasonModel(data))).toEqual(["games-heading"]);
    const articles = [{ title: "סיפור העונה", source: null, url: "https://example.com/a" }];
    expect(ids(seasonModel({ ...data, articles }))).toEqual(["games-heading", "articles-heading"]);
  });
});

describe("seasonModel collectible tiles", () => {
  const data = seasonWith("football", {});

  it("has none for a season with no game, whatever the counts", () => {
    const model = seasonModel({ ...data, collectibles: tickets, song_count: 3 });
    expect(model.collect).toBeNull();
    expect(model.noGames).toBe(true);
  });

  it("has none when no tile has a number", () => {
    expect(seasonModel({ ...data, games: [game] }).collect).toBeNull();
  });

  it("opens the tickets portal filtered to the season (T183)", () => {
    const model = seasonModel({ ...data, games: [game], collectibles: tickets });
    expect(model.collect?.items.ticket?.href).toBe("/tickets?season=2021-22#results");
  });

  it("opens the songs page filtered to the season, with the same number", () => {
    const model = seasonModel({ ...data, games: [game], song_count: 3 });
    expect(model.collect?.songs).toEqual({
      count: 3,
      href: links.songs({ sport: "football", season: "2021-22" }),
    });
    expect(seasonModel({ ...data, games: [game], collectibles: tickets }).collect).toMatchObject({
      songs: undefined,
    });
  });
});
