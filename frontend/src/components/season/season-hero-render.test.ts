import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SeasonGames } from "@/lib/api/types";
import { seasonHeroModel } from "@/lib/season/hero";
import { SeasonHero } from "./season-hero";

// A season with titles and no game at all (football 1937/38 on the whole wiki).
const EMPTY: SeasonGames = {
  sport: "football",
  season: { id: 1, label: "1937/38", slug: "1937-38", start_year: 1937 },
  record: {
    games: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    no_result: 0,
    scored: 0,
    conceded: 0,
    clean_sheets: 0,
  },
  achievements: [
    {
      competition: { id: 1, name: "ליגה", official: true, kind: "league" },
      edition: null,
      stage: null,
      title: "championship",
    },
  ],
  games: [],
  competition_pages: {},
  squad: { coaches: [], staff: [], players: [], scorers_ranked: true, lineups_partial: false },
  leaders: null,
  numbers: null,
  tables: [],
  collectibles: { poster: 0, ticket: 0, program: 0, scarf: 0, season_card: 0 },
  song_count: 0,
  library: [],
  articles: [],
  previous: null,
  next: null,
};

function render(data: SeasonGames, next: SeasonGames["next"] = null): string {
  const model = seasonHeroModel(data, { previous: null, next });
  return renderToStaticMarkup(createElement(SeasonHero, { model, sport: data.sport }));
}

describe("SeasonHero of a season with no game", () => {
  const out = render(EMPTY);

  it("has no games count, no span line and no facts strip", () => {
    expect(out).not.toContain("משחקים רשמיים");
    expect(out).not.toContain("אין משחקים");
    expect(out).not.toMatch(/class="[^"]*accent/);
    expect(out).not.toMatch(/class="[^"]*facts/);
  });

  it("says the newest season is the current one, and only that", () => {
    expect(out).toContain("העונה הנוכחית");
    const older = render(EMPTY, { id: 9, label: "1938/39", slug: "1938-39", start_year: 1938 });
    expect(older).not.toContain("העונה הנוכחית");
  });

  it("keeps the title and the shelf", () => {
    expect(out).toContain("עונת 1937/38");
    expect(out).toContain("אליפות");
  });
});
