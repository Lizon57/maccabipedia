// The shelves of the portal when nothing is filtered (T183): which items each shows. A shelf with
// an "all" link shows the first of what its address picks, so the link's number is true.
import type { TicketClub } from "@/lib/api/types";
import { parseFilters, seasonValue, type TicketsAddress, ticketsQuery } from "./filters";
import { cardsIn, selectTickets, type TicketRow } from "./select";

/** The id of a shelf's heading. */
export const shelfId = (key: string) => `shelf-${key}`;

export const SHELF_SIZE = 10;
/** A season is "the newest" once it has this many tickets. */
export const NEW_SEASON_MIN = 5;
/** The derby's club, by name: its ID differs in each branch. */
const DERBY_CLUB = "הפועל תל אביב";

export type ShelfModel = {
  key: string;
  title: string;
  items: TicketRow[];
  /** The "all" link: how many items it opens and which filter; none for the finals. */
  all: { count: number; cards: number; address: TicketsAddress } | null;
};

/** The newest season with at least `NEW_SEASON_MIN` tickets (season cards not counted). */
export function newestFullSeason(rows: readonly TicketRow[]): string | null {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.kind !== "ticket") continue;
    for (const label of row.seasons) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const full = [...counts].filter(([, count]) => count >= NEW_SEASON_MIN).map(([label]) => label);
  return full.sort((a, b) => b.localeCompare(a))[0] ?? null;
}

/** `rows`: one branch's; `clubs`: that branch's. */
export function buildShelves(
  rows: readonly TicketRow[],
  clubs: readonly TicketClub[],
): ShelfModel[] {
  const sport = rows[0]?.sport;
  if (sport === undefined) return [];
  const linked = (key: string, title: string, asked: TicketsAddress): ShelfModel => {
    const address = { sport, ...asked };
    const query = Object.fromEntries(new URLSearchParams(ticketsQuery(address)));
    const { matches } = selectTickets(rows, parseFilters(query));
    return {
      key,
      title,
      items: matches.slice(0, SHELF_SIZE),
      all: { count: matches.length, cards: cardsIn(matches), address },
    };
  };
  const season = newestFullSeason(rows);
  const derby = clubs.find((club) => club.name === DERBY_CLUB);
  const finals = rows.filter((row) => row.games.some((game) => game.final));
  return [
    ...(season === null
      ? []
      : [linked("season", `עונת ${season}`, { season: seasonValue(season) })]),
    linked("europe", "לילות אירופיים", { group: "international" }),
    linked("cards", "מנויים", { kind: "card" }),
    ...(derby === undefined
      ? []
      : [linked("derby", `דרבי מול ${DERBY_CLUB}`, { opponent: derby.id })]),
    { key: "finals", title: "גמרים", items: finals.slice(0, SHELF_SIZE), all: null },
  ].filter((shelf) => shelf.items.length > 0);
}
