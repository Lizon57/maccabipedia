// A competition's page as the API sends it, of as many games and seasons as a test asks.
import type { CompetitionPage, CompetitionSeason } from "../api/types";
import { venuePage } from "../venue/venue.fixtures";

/** A season of the table; `title`: won, with the title game `game` (null: not marked). */
export function season(year: number, changes: Partial<CompetitionSeason> = {}): CompetitionSeason {
  const label = `${year}/${String((year + 1) % 100).padStart(2, "0")}`;
  return {
    season: { id: year, label, slug: label.replace("/", "-"), start_year: year },
    name: "גביע הטוטו",
    achievements: [],
    games: 2,
    wins: 1,
    draws: 0,
    losses: 1,
    title_game: null,
    ...changes,
  };
}

export function achievement(
  stage: string | null,
  title: "trophy" | null = null,
  edition: string | null = null,
): CompetitionSeason["achievements"][number] {
  return {
    competition: { id: 9, name: "גביע הטוטו", official: true, kind: "cup" },
    edition,
    stage,
    title,
  };
}

/** A competition of `count` games, built on the venue's page: the shared blocks are the same. */
export function competitionPage(
  count: number,
  changes: Partial<CompetitionPage> = {},
): CompetitionPage {
  const place = venuePage(count);
  return {
    sport: "football",
    id: 9,
    name: "גביע הטוטו",
    names: [],
    cup: "other",
    seasons_count: 2,
    won: 0,
    runner_up: 0,
    seasons: [season(2021), season(1993, { achievements: [achievement("חצי גמר")] })],
    view: { ...place.view, competitions: [] },
    games: place.games,
    ...changes,
  };
}
