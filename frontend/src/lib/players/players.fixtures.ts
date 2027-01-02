// Rows of the players portal's answers, for tests.
import type { PlayerRow, SquadMember } from "../api/types";

let nextId = 1;

export function playerRow(over: Partial<PlayerRow> = {}): PlayerRow {
  const id = nextId++;
  const name = over.name ?? `שחקן ${id}`;
  return {
    id,
    name,
    search: name,
    position: "defender",
    spells: [{ first_year: 1990, last_year: 1995, current: false }],
    seasons: 5,
    decades: [1990],
    games: 10,
    scored: 3,
    scored_partial: false,
    last_game: "1995-05-01",
    origin: null,
    in_squad: false,
    titles: 0,
    cups: [],
    on_site: [],
    ...over,
  };
}

export function squadMember(over: Partial<SquadMember> = {}): SquadMember {
  return {
    name: "שחקן",
    player_id: 7,
    number: 9,
    position: "attacker",
    birth_date: "2000-06-01",
    height_cm: 180,
    origin: null,
    games: 0,
    ...over,
  };
}
