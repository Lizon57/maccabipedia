// Which items a set of filters picks, and the counts beside the chips (T183). The rows come from
// the API newest first, and every list here keeps that order. An item counts once, by any of its
// seasons or clubs, so a list's number is the number on the season's or club's tile.
import type { Sport, TicketClub, TicketGame, TicketItem, TicketList } from "@/lib/api/types";
import { SPORTS } from "@/lib/params";
import { searchKey } from "@/lib/search-key";
import { type Filters, GROUPS, KINDS, seasonValue, type TicketKind } from "./filters";

export type TicketRow = TicketItem & { sport: Sport };

/** The items of the branches asked, one list; each branch keeps its order. */
export const ticketRows = (lists: readonly TicketList[]): TicketRow[] =>
  lists.flatMap(({ sport, items }) => items.map((item) => ({ ...item, sport })));

/** The chip an item counts under; null for a kind with no chips. */
export function kindOf(item: TicketItem): TicketKind | null {
  if (item.kind === "season_card") return "card";
  return item.kind === "ticket" ? "ticket" : null;
}

export const cardsIn = (rows: readonly TicketItem[]): number =>
  rows.filter((row) => kindOf(row) === "card").length;

type Skip = "sport" | "kind" | "group" | null;

/** Whether a game is one the filters ask for. */
function gameFits(game: TicketGame, { opponent, group }: Pick<Filters, "opponent" | "group">) {
  return (
    (opponent === null || String(game.club_id) === opponent) &&
    (group === null || game.group === group)
  );
}

/** The game a tile says and opens: of two, the one that fits the filters, else the first. */
export function shownGame(item: TicketItem, filters?: Filters): TicketGame | null {
  const fitting = filters && item.games.find((game) => gameFits(game, filters));
  return fitting ?? item.games[0] ?? null;
}

/** Whether the row's words hold the text, as a key. A key that starts with a digit must start a
 * number: "1.12.2026" is not in "21.12.2026", nor "1 בדצמבר" in "21 בדצמבר"; "12.2026" is. */
function textFits({ search }: TicketRow, key: string): boolean {
  if (!/^\d/.test(key)) return search.includes(key);
  for (let at = search.indexOf(key); at !== -1; at = search.indexOf(key, at + 1)) {
    if (at === 0 || !/\d/.test(search.charAt(at - 1))) return true;
  }
  return false;
}

/** `key`: the typed text as a key, made once for all the rows. */
function matches(row: TicketRow, filters: Filters, key: string, skip: Skip): boolean {
  if (skip !== "sport" && row.sport !== filters.sport) return false;
  if (skip !== "kind" && filters.kind !== null && kindOf(row) !== filters.kind) return false;
  if (filters.season !== null && !row.seasons.some((s) => seasonValue(s) === filters.season)) {
    return false;
  }
  const games = {
    // another branch has other clubs: its chip's press drops the opponent, so its number does too
    opponent: skip === "sport" && row.sport !== filters.sport ? null : filters.opponent,
    group: skip === "group" ? null : filters.group,
  };
  if (
    (games.opponent !== null || games.group !== null) &&
    !row.games.some((game) => gameFits(game, games))
  ) {
    return false;
  }
  return textFits(row, key);
}

export type TicketCounts = {
  sport: Readonly<Record<Sport, number>>;
  kind: Readonly<Record<TicketKind, number>>;
  group: Readonly<Record<(typeof GROUPS)[number], number>>;
};

export type Selection = {
  /** Every item the filters pick, in the rows' order. */
  matches: TicketRow[];
  /** Each chip's number: the items the OTHER filters pick, so a press shows what it would give. A
   * other branch's chip leaves the opponent out, as its press does. */
  counts: TicketCounts;
};

function countBy<K extends string>(keys: readonly K[], of: (key: K) => number): Record<K, number> {
  return Object.fromEntries(keys.map((key) => [key, of(key)])) as Record<K, number>;
}

export function selectTickets(rows: readonly TicketRow[], filters: Filters): Selection {
  const key = searchKey(filters.q);
  const without = (skip: Skip) => rows.filter((row) => matches(row, filters, key, skip));
  const sports = without("sport");
  const kinds = without("kind");
  const groups = without("group");
  return {
    matches: without(null),
    counts: {
      sport: countBy(SPORTS, (sport) => sports.filter((row) => row.sport === sport).length),
      kind: countBy(KINDS, (kind) => kinds.filter((row) => kindOf(row) === kind).length),
      // an item of two games of a group counts once
      group: countBy(
        GROUPS,
        (group) =>
          groups.filter((row) =>
            row.games.some((game) => gameFits(game, { opponent: filters.opponent, group })),
          ).length,
      ),
    },
  };
}

export type SeasonOption = { value: string; label: string };

/** The seasons that have items, newest first. */
export function seasonOptions(rows: readonly TicketRow[]): SeasonOption[] {
  const labels = new Set(rows.flatMap((row) => row.seasons));
  return [...labels]
    .sort((a, b) => b.localeCompare(a))
    .map((label) => ({ value: seasonValue(label), label }));
}

/** The clubs the box lists for a branch, in the API's order (by name). */
export const opponentOptions = (lists: readonly TicketList[], sport: Sport): TicketClub[] =>
  lists.find((list) => list.sport === sport)?.clubs ?? [];

/** The filters without a season or an opponent the branch does not have. */
export function fitting(
  asked: Filters,
  seasons: readonly SeasonOption[],
  clubs: readonly TicketClub[],
): Filters {
  return {
    ...asked,
    season: seasons.some((each) => each.value === asked.season) ? asked.season : null,
    opponent: clubs.some((each) => String(each.id) === asked.opponent) ? asked.opponent : null,
  };
}
