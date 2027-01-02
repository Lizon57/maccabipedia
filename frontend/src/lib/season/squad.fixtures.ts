import type { SeasonGames, Sport, Squad, SquadCoach, SquadPlayer } from "../api/types";

let nextId = 1;

/** A player with the plain defaults; override what the case is about. */
export function player(over: Partial<SquadPlayer> & { name?: string }): SquadPlayer {
  const { name, ...rest } = over;
  const id = nextId++;
  return {
    person: { id, name: name ?? `שחקן ${id}`, placeholder: false, has_page: false },
    number: id,
    position: null,
    games: 10,
    scored: 0,
    clean_sheets: 0,
    captain: false,
    home_player: false,
    naturalized: false,
    foreign: false,
    origin: null,
    scored_partial: false,
    top_scorer: false,
    height_cm: null,
    ...rest,
  };
}

export function coach(over: Partial<SquadCoach> & { name?: string }): SquadCoach {
  const { name, ...rest } = over;
  const id = 1000 + nextId++;
  return {
    person: { id, name: name ?? `מאמן ${id}`, placeholder: false, has_page: false },
    first_game: "2021-07-22",
    last_game: "2021-10-25",
    games: 18,
    wins: 8,
    draws: 4,
    losses: 6,
    ...rest,
  };
}

export const emptySquad = (): Squad => ({
  coaches: [],
  staff: [],
  players: [],
  scorers_ranked: true,
  lineups_partial: false,
});

/** A season of `sport` with `squad`; only the squad matters to the squad model. */
export function seasonWith(sport: Sport, squad: Partial<Squad>): SeasonGames {
  return {
    sport,
    season: { id: 1, label: "2021/22", slug: "2021-22", start_year: 2021 },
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
    achievements: [],
    games: [],
    competition_pages: {},
    squad: { ...emptySquad(), ...squad },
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
}
