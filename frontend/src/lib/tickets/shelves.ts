// The shelves of the portal when nothing is filtered (T183): which items each shows. A shelf with
// an "all" link shows the first of what its address picks, so the link's number is true.
import type { TicketClub } from "@/lib/api/types";
import { parseFilters, seasonValue, type TicketsAddress, ticketsQuery } from "./filters";
import { PORTALS, type PortalKey, type ShelfKey } from "./portals";
import { cardsIn, selectTickets, type TicketRow } from "./select";

/** The id of a shelf's heading. */
export const shelfId = (key: string) => `shelf-${key}`;

export const SHELF_SIZE = 10;
/** A season is "the newest" once it has this many items. */
export const NEW_SEASON_MIN = 5;
/** The derby's club, by name: its ID differs in each branch. */
const DERBY_CLUB = "הפועל תל אביב";

export type ShelfModel = {
  key: ShelfKey;
  title: string;
  items: TicketRow[];
  /** The "all" link: how many items it opens and which filter; none for the finals and the
   * oldest. */
  all: { count: number; cards: number; address: TicketsAddress } | null;
};

/** The newest season with at least `NEW_SEASON_MIN` items (season cards not counted). */
export function newestFullSeason(rows: readonly TicketRow[]): string | null {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.kind === "season_card") continue;
    for (const label of row.seasons) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const full = [...counts].filter(([, count]) => count >= NEW_SEASON_MIN).map(([label]) => label);
  return full.sort((a, b) => b.localeCompare(a))[0] ?? null;
}

/** `rows`: one branch's; `clubs`: that branch's. */
export function buildShelves(
  rows: readonly TicketRow[],
  clubs: readonly TicketClub[],
  portal: PortalKey = "tickets",
): ShelfModel[] {
  const sport = rows[0]?.sport;
  if (sport === undefined) return [];
  const { kinds, shelves } = PORTALS[portal];
  const linked = (key: ShelfKey, title: string, asked: TicketsAddress): ShelfModel => {
    const address = { sport, ...asked };
    const query = Object.fromEntries(new URLSearchParams(ticketsQuery(address)));
    const { matches } = selectTickets(rows, parseFilters(query, kinds));
    return {
      key,
      title,
      items: matches.slice(0, SHELF_SIZE),
      all: { count: matches.length, cards: cardsIn(matches), address },
    };
  };
  const unlinked = (key: ShelfKey, title: string, items: TicketRow[]): ShelfModel => ({
    key,
    title,
    items,
    all: null,
  });
  const drawn: Record<ShelfKey, () => ShelfModel | null> = {
    season: () => {
      const season = newestFullSeason(rows);
      if (season === null) return null;
      return linked("season", `עונת ${season}`, { season: seasonValue(season) });
    },
    europe: () => linked("europe", "לילות אירופיים", { group: "international" }),
    cards: () => linked("cards", "מנויים", { kind: "card" }),
    // the rows are newest first: the oldest stands first
    oldest: () => unlinked("oldest", "הכרזות הראשונות", rows.slice(-SHELF_SIZE).reverse()),
    derby: () => {
      const derby = clubs.find((club) => club.name === DERBY_CLUB);
      if (derby === undefined) return null;
      return linked("derby", `דרבי מול ${DERBY_CLUB}`, { opponent: derby.id });
    },
    finals: () => {
      const finals = rows.filter((row) => row.games.some((game) => game.final));
      return unlinked("finals", "גמרים", finals.slice(0, SHELF_SIZE));
    },
  };
  return shelves.flatMap((key) => {
    const shelf = drawn[key]();
    return shelf === null || shelf.items.length === 0 ? [] : [shelf];
  });
}
