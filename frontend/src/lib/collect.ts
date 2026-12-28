import type { Collectibles } from "@/lib/api/types";
import { COLLECT_TILES, type CollectKind } from "@/lib/labels";

/** What a group holds: the number of items, and the page that lists them (T69; none until then). */
export type CollectItems = Partial<Record<CollectKind, { count: number; href?: string }>>;

/** The tiles' numbers from the API's counts (T57): a kind with no items is left out, so its tile
 * says "(בקרוב)" and never "0". */
export function collectItems(counts: Collectibles): CollectItems {
  const items: CollectItems = {};
  for (const { kind } of COLLECT_TILES) {
    if (counts[kind] > 0) items[kind] = { count: counts[kind] };
  }
  return items;
}

/** Whether a season's section has anything to say: some tile with a number, the songs tile
 * included. All "(בקרוב)" (the oldest seasons) is no section. */
export function hasNumber(items: CollectItems, songs: number): boolean {
  return Object.keys(items).length > 0 || songs > 0;
}
