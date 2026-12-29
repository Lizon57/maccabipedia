// "כל השחקנים" (T44) as data: which rows the filters pick, in which order, and what a row says.
// Unknown is "–", never 0, and last in its sort; ties go by more games, then name. Pure.
import type { PlayerRow, Sport } from "../api/types";
import { formatNumber } from "../format";
import {
  decadeText,
  gameWord,
  mostScoredText,
  NO_POSITION_LABEL,
  PLAYERS_ALL_POSITIONS,
  PLAYERS_ALL_YEARS,
  PLAYERS_SORT_LABELS,
  POSITION_LABEL,
  POSITION_ONE_LABEL,
  POSITIONS_BY_SPORT,
  seasonsCountText,
} from "../labels";
import type { PlayerPhoto } from "../player/photo";
import { links } from "../routes";
import { searchKey } from "../search-key";
import { type Years, yearsOf } from "../years";
import { type PlayersFilters, type PlayersSort, SHOWN_STEP, SORTS } from "./address";

const hebrew = new Intl.Collator("he");

/** What the list's "scored" column counts. */
export function scoredUnit(sport: Sport, one = false): string {
  if (sport === "football") return one ? "שער" : "שערים";
  return one ? "נקודה" : "נקודות";
}

function matches(row: PlayerRow, filters: PlayersFilters, key: string): boolean {
  if (key !== "" && !row.search.includes(key)) return false;
  if (filters.position === "none" && row.position !== null) return false;
  if (filters.position !== null && filters.position !== "none") {
    if (row.position !== filters.position) return false;
  }
  return filters.decade === null || row.decades.includes(filters.decade);
}

const COMPARE: Record<PlayersSort, (a: PlayerRow, b: PlayerRow) => number> = {
  games: () => 0, // the tie rule below is the whole order
  name: (a, b) => hebrew.compare(a.name, b.name),
  newest: (a, b) => b.last_game.localeCompare(a.last_game),
  scored: (a, b) => (b.scored ?? -1) - (a.scored ?? -1),
};

/** Every player the filters pick, in the chosen order. */
export function selectPlayers(rows: readonly PlayerRow[], filters: PlayersFilters): PlayerRow[] {
  if (filters.invalid) return [];
  const key = searchKey(filters.q);
  const compare = COMPARE[filters.sort];
  return rows
    .filter((row) => matches(row, filters, key))
    .sort((a, b) => compare(a, b) || b.games - a.games || hebrew.compare(a.name, b.name));
}

export type Option = { value: string; label: string };

export function positionOptions(sport: Sport): Option[] {
  return [
    { value: "", label: PLAYERS_ALL_POSITIONS },
    ...POSITIONS_BY_SPORT[sport].map((value) => ({ value, label: POSITION_LABEL[value] })),
    { value: "none", label: NO_POSITION_LABEL },
  ];
}

/** The decades somebody of the sport played in, newest first. */
export function decadeOptions(rows: readonly PlayerRow[]): Option[] {
  const decades = [...new Set(rows.flatMap((row) => row.decades))].sort((a, b) => b - a);
  return [
    { value: "", label: PLAYERS_ALL_YEARS },
    ...decades.map((decade) => ({ value: String(decade), label: decadeText(decade) })),
  ];
}

export function sortOptions(sport: Sport): Option[] {
  const words = { ...PLAYERS_SORT_LABELS, scored: mostScoredText(scoredUnit(sport)) };
  return SORTS.map((value) => ({ value, label: words[value] }));
}

export type PlayerRowModel = {
  id: number;
  name: string;
  href: string | null;
  photo: PlayerPhoto | null;
  position: string;
  /** One or two spells; more are first to last with the number of seasons. */
  years: Years[];
  seasonsNote: string | null;
  games: string;
  gamesWord: string;
  scored: string;
  /** Exactly 1: the unit beside it is the singular, as "1 משחק". */
  oneScored: boolean;
};

export function rowModel(row: PlayerRow, photo: PlayerPhoto | null): PlayerRowModel {
  const long = row.spells.length > 2;
  const first = row.spells[0];
  const last = row.spells.at(-1);
  const spells =
    long && first !== undefined && last !== undefined
      ? [{ first_year: first.first_year, last_year: last.last_year, current: last.current }]
      : row.spells;
  return {
    id: row.id,
    name: row.name,
    href: links.player(row.id),
    photo,
    position: row.position === null ? "" : POSITION_ONE_LABEL[row.position],
    years: spells.map((spell) => yearsOf(spell.first_year, spell.last_year, spell.current)),
    seasonsNote: long ? `(${seasonsCountText(row.seasons)})` : null,
    games: formatNumber(row.games),
    gamesWord: gameWord(row.games),
    scored:
      row.scored === null ? "–" : `${formatNumber(row.scored)}${row.scored_partial ? "*" : ""}`,
    oneScored: row.scored === 1,
  };
}

export type ListModel = {
  /** Everyone the filters pick. */
  found: number;
  rows: PlayerRowModel[];
  /** How many the next press adds; 0 when all are shown. */
  more: number;
  /** A "–" or a "*" is on screen, so the footnote says what it means. */
  note: boolean;
  /** The first player of the next press, which the focus moves to; null when all are shown. */
  nextId: number | null;
};

/** `photoOf` is handed in: it is read on the server only, and the filter box imports this file in the
 * browser. */
export function listModel(
  rows: readonly PlayerRow[],
  filters: PlayersFilters,
  photoOf: (id: number) => PlayerPhoto | null,
): ListModel {
  const found = selectPlayers(rows, filters);
  const shown = found.slice(0, filters.show);
  return {
    found: found.length,
    rows: shown.map((row) => rowModel(row, photoOf(row.id))),
    more: Math.min(SHOWN_STEP, found.length - shown.length),
    note: shown.some((row) => row.scored === null || row.scored_partial),
    nextId: found[shown.length]?.id ?? null,
  };
}
