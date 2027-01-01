// The words the tickets and posters portals share (T183, T193); what differs is in `portals.ts`.
import type { TicketGroupName } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import type { TicketKind } from "./filters";
import { type Holds, type Noun, PORTALS, type PortalKey } from "./portals";

export const CARD_NAME = "מנוי";
export const NO_GAME_NAME = "משחק לא רשום";

export const KIND_CHIP_LABEL: Readonly<Record<TicketKind, string>> = {
  ticket: "כרטיסים",
  card: "מנויים",
};

export const GROUP_CHIP_LABEL: Readonly<Record<TicketGroupName, string>> = {
  league: "ליגה",
  cup: "גביעים",
  international: "בינלאומי",
};

export function holds(count: number, cards: number): Holds {
  if (cards === 0) return "items";
  return cards === count ? "cards" : "both";
}

function noun(portal: PortalKey, count: number, cards: number): Noun {
  const { nouns } = PORTALS[portal];
  return nouns[holds(count, cards)] ?? nouns.items;
}

/** The results' heading: "37 כרטיסים ומנויים", the number of the tile that leads there. */
export function foundText(portal: PortalKey, count: number, cards: number): string {
  const { one, many } = noun(portal, count, cards);
  return count === 1 ? one : `${formatNumber(count)} ${many}`;
}

/** The button under the results: "עוד כרטיסים". */
export const moreWord = (portal: PortalKey, count: number, cards: number): string =>
  `עוד ${noun(portal, count, cards).many}`;

/** A shelf's link: "כל המנויים (30)". */
export const allText = (portal: PortalKey, count: number, cards: number): string =>
  `${noun(portal, count, cards).all} (${formatNumber(count)})`;
