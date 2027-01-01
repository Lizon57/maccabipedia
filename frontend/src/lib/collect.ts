import type { Collectibles } from "@/lib/api/types";
import { COLLECT_TILES, type CollectKind, TICKETS_TITLE } from "@/lib/labels";
import { links } from "@/lib/routes";
import type { TicketsAddress } from "@/lib/tickets/filters";

/** What a group holds: the number of items, and the page that lists them (T69; none until then). */
export type CollectItems = Partial<
  Record<CollectKind, { count: number; href?: string; name?: string }>
>;

/** The tiles that open a portal of their own kind. */
const PORTAL_LINKS: Partial<Record<CollectKind, (address: TicketsAddress) => string | null>> = {
  ticket: links.tickets,
  poster: links.posters,
};

/** The tiles' numbers from the API's counts (T57): a kind with no items is left out, so its tile
 * says "(בקרוב)" and never "0". The tickets tile counts the season cards too (and says so in its
 * name). With `address` (the page's season or club) the tickets' and posters' tiles open their
 * portals filtered so (T183, T193). */
export function collectItems(counts: Collectibles, address?: TicketsAddress): CollectItems {
  const items: CollectItems = {};
  for (const { kind } of COLLECT_TILES) {
    const count = counts[kind] + (kind === "ticket" ? counts.season_card : 0);
    if (count === 0) continue;
    const href = address ? (PORTAL_LINKS[kind]?.(address) ?? null) : null;
    const name = kind === "ticket" && counts.season_card > 0 ? TICKETS_TITLE : undefined;
    items[kind] = { count, ...(href === null ? {} : { href }), ...(name && { name }) };
  }
  return items;
}

/** Whether a season's section has anything to say: some tile with a number, the songs tile
 * included. All "(בקרוב)" (the oldest seasons) is no section. */
export function hasNumber(items: CollectItems, songs: number): boolean {
  return Object.keys(items).length > 0 || songs > 0;
}
