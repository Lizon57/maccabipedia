// A coach's page as the API sends it, of as many games as a test asks. The numbers are small and
// made up.
import type { CoachPage, CoachTotals, Sport, TeamSum } from "../api/types";
import { twoNames } from "../opponent/opponent.fixtures";

export const sum = (value: number | null, partial = false): TeamSum => ({ value, partial });

/** A row of `games` games, all won but the drawn and lost ones, with every team number known. */
export function coachTotals(
  sport: Sport,
  games: number,
  record: Partial<CoachTotals["record"]> = {},
): CoachTotals {
  return {
    record: {
      games,
      wins: games,
      draws: 0,
      losses: 0,
      no_result: 0,
      scored: games * 2,
      conceded: games,
      clean_sheets: 0,
      ...record,
    },
    football: sport === "football" ? { assists: sum(3), yellow: sum(2), red: sum(0) } : null,
    basketball:
      sport === "basketball"
        ? {
            assists: sum(90),
            rebounds: sum(200),
            blocks: sum(10),
            steals: sum(40),
            turnovers: sum(70),
            fouls: sum(120),
          }
        : null,
  };
}

/** A coach of `games` games: moments (and best games, in basketball) from 6, as the API. */
export function coachPage(
  games: number,
  sport: Sport = "football",
  changes: Partial<CoachPage> = {},
): CoachPage {
  const [first] = twoNames().games;
  if (first === undefined) throw new Error("no games in the fixture");
  const total = coachTotals(sport, games);
  const competition = { id: 1, name: "ליגת העל", official: true, kind: "league" as const };
  const full = games > 5;
  return {
    sport,
    person: { id: 7, name: "מאמן לדוגמה", placeholder: false, has_page: true },
    as_player: null,
    library: [],
    birth_date: "1950-03-04",
    death_date: null,
    birth_city: null,
    birth_country: null,
    total,
    periods: [
      {
        first_game: "1991-09-07",
        last_game: "1992-05-09",
        current: false,
        total,
        seasons: [
          {
            season: { id: 3, label: "1991/92", slug: "1991-92", start_year: 1991 },
            titles: 1,
            total,
            competitions: [{ competition, total }],
          },
        ],
      },
    ],
    titles: [{ title: "championship", name: "אליפות", seasons: ["1991/92"] }],
    kinds: [{ kind: "league", total, competitions: [{ competition, total }] }],
    opponents: [{ opponent: { id: 254, name: "הפועל חיפה" }, total }],
    opponent_count: 1,
    song: null,
    album: { stickers: 0, photos: 0 },
    moments: full ? [{ game: { ...first, title: null }, events: ["debut"] }] : [],
    best_games:
      full && sport === "basketball"
        ? [{ stat: "assists", value: 34, partial: true, game: first }]
        : [],
    games: Array.from({ length: Math.min(games, 10) }, (_, i) => ({ ...first, id: first.id + i })),
    ...changes,
  };
}
