import type { TeamSide } from "../api/types";

export type Box = { left: number; right: number; top: number; bottom: number };

/** The card keeps this far from the edges of the box it must stay in (px). */
export const CARD_EDGE = 8;
/** The gap between an event and its card (px); the card's CSS has the same 6px. */
export const CARD_GAP = 6;

/** How far to move the card (px) so it is whole inside `view`.
 *
 * - `card` is where it stands now: moved by nothing, the shown card of an event.
 * - `event` is the event it belongs to. A card opens down from Maccabi's events and up from the
 *   opponent's (`side`); where that side has no room but the other has, it opens on the other.
 *   Where neither has, it is pushed back into the box (the top edge wins when it is taller).
 * - Sideways it is moved until it fits, the start edge winning when it is wider. */
export function placeCard({
  card,
  event,
  view,
  side,
}: {
  card: Box;
  event: Box;
  view: Box;
  side: TeamSide;
}): { x: number; y: number } {
  const from = view.left + CARD_EDGE;
  const to = view.right - CARD_EDGE;
  let x = card.right > to ? to - card.right : 0;
  if (card.left + x < from) x = from - card.left;

  const height = card.bottom - card.top;
  const low = view.top + CARD_EDGE;
  const high = view.bottom - CARD_EDGE - height;
  const fits = (top: number) => top >= low && top <= high;
  const down = event.bottom + CARD_GAP;
  const up = event.top - CARD_GAP - height;
  const own = side === "maccabi" ? down : up;
  const other = side === "maccabi" ? up : down;
  let top = own;
  if (!fits(own)) top = fits(other) ? other : Math.max(low, Math.min(own, high));
  return { x, y: top - card.top };
}

type Ordered = { zone: boolean; order: number; at: number };

/** The order of the game for the keyboard and for screen readers: the events with a known minute
 * first, by minute, then the unknown ones in the wiki's order; events of one minute by where they
 * are drawn. (The drawn order alone puts a mark that was moved aside before an earlier minute.) */
export function inGameOrder(a: Ordered, b: Ordered): number {
  return Number(a.zone) - Number(b.zone) || a.order - b.order || a.at - b.at;
}
