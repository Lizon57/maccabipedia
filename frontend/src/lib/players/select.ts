// "כל השחקנים" (T44) as data: which rows the filters pick, in which order, and what a row says.
// Unknown is "–", never 0, and last in its sort; ties go by more games, then name. Pure.
import type { PlayerRow, Sport } from "../api/types";
import { formatNumber } from "../format";
import {
  gameWord,
  mostScoredText,
  PLAYERS_SORT_LABELS,
  POSITION_ONE_LABEL,
  seasonsCountText,
  titlesWord,
} from "../labels";
import type { PlayerPhoto } from "../player/photo";
import { pick, searched } from "../portal/choose";
import { links } from "../routes";
import { type Years, yearsOf } from "../years";
import { type PlayersFilters, type PlayersSort, SHOWN_STEP, SORTS } from "./address";
import { playerRules } from "./panel";

const hebrew = new Intl.Collator("he");

/** What the list's "scored" column counts. */
export function scoredUnit(sport: Sport, one = false): string {
  if (sport === "football") return one ? "שער" : "שערים";
  return one ? "נקודה" : "נקודות";
}

const COMPARE: Record<PlayersSort, (a: PlayerRow, b: PlayerRow) => number> = {
  games: () => 0, // the tie rule below is the whole order
  name: (a, b) => hebrew.compare(a.name, b.name),
  newest: (a, b) => b.last_game.localeCompare(a.last_game),
  scored: (a, b) => (b.scored ?? -1) - (a.scored ?? -1),
  titles: (a, b) => b.titles - a.titles,
};

/** Every player the filters pick, as the rows come. */
export function pickPlayers(rows: readonly PlayerRow[], filters: PlayersFilters): PlayerRow[] {
  return pick(playerRules(filters.sport), searched(rows, filters.q), filters);
}

/** Every player the filters pick, in the chosen order. */
export function selectPlayers(rows: readonly PlayerRow[], filters: PlayersFilters): PlayerRow[] {
  const compare = COMPARE[filters.sort];
  return pickPlayers(rows, filters).sort(
    (a, b) => compare(a, b) || b.games - a.games || hebrew.compare(a.name, b.name),
  );
}

export type Option = { value: string; label: string };

/** The orders, the usual one's value "" as the address holds it. */
export function sortOptions(sport: Sport): Option[] {
  const words = { ...PLAYERS_SORT_LABELS, scored: mostScoredText(scoredUnit(sport)) };
  return SORTS.map((value) => ({ value: value === "games" ? "" : value, label: words[value] }));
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
  /** The second number: goals or points, or titles when they order the list. */
  scored: string;
  /** What it counts, one of them in the singular, as "1 משחק". */
  scoredWord: string;
};

export function rowModel(
  row: PlayerRow,
  photo: PlayerPhoto | null,
  { sport, sort }: Pick<PlayersFilters, "sport" | "sort">,
): PlayerRowModel {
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
    ...(sort === "titles"
      ? { scored: formatNumber(row.titles), scoredWord: titlesWord(row.titles) }
      : {
          scored:
            row.scored === null
              ? "–"
              : `${formatNumber(row.scored)}${row.scored_partial ? "*" : ""}`,
          scoredWord: scoredUnit(sport, row.scored === 1),
        }),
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

/** `photoOf` is handed in: it is read on the server only. */
export function listModel(
  rows: readonly PlayerRow[],
  filters: PlayersFilters,
  photoOf: (id: number) => PlayerPhoto | null,
): ListModel {
  const found = selectPlayers(rows, filters);
  const shown = found.slice(0, filters.show);
  return {
    found: found.length,
    rows: shown.map((row) => rowModel(row, photoOf(row.id), filters)),
    more: Math.min(SHOWN_STEP, found.length - shown.length),
    // The titles are always known, so that order leaves nothing to explain.
    note: filters.sort !== "titles" && shown.some((r) => r.scored === null || r.scored_partial),
    nextId: found[shown.length]?.id ?? null,
  };
}
