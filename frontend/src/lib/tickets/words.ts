// The tickets portal's own words (T183).
import type { TicketGroupName } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { TICKETS_TITLE } from "@/lib/labels";
import type { TicketKind } from "./filters";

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

/** What a list holds, by its number of items and of season cards among them: the words name only
 * what is there. */
export type Holds = "tickets" | "cards" | "both";

export function holds(count: number, cards: number): Holds {
  if (cards === 0) return "tickets";
  return cards === count ? "cards" : "both";
}

const NOUN: Readonly<Record<Holds, string>> = {
  tickets: "כרטיסים",
  cards: "מנויים",
  both: TICKETS_TITLE,
};

/** The results' heading: "37 כרטיסים ומנויים", the number of the tile that leads there. */
export function foundText(count: number, cards: number): string {
  if (count === 1) return cards === 1 ? "מנוי אחד" : "כרטיס אחד";
  return `${formatNumber(count)} ${NOUN[holds(count, cards)]}`;
}

/** The button under the results: "עוד כרטיסים". */
export const moreWord = (count: number, cards: number): string =>
  `עוד ${NOUN[holds(count, cards)]}`;

const ALL_WORD: Readonly<Record<Holds, string>> = {
  tickets: "כל הכרטיסים",
  cards: "כל המנויים",
  both: "כל הכרטיסים והמנויים",
};

/** A shelf's link: "כל המנויים (30)". */
export const allText = (count: number, cards: number): string =>
  `${ALL_WORD[holds(count, cards)]} (${formatNumber(count)})`;

export const TICKETS_FAIL_TITLE = "הכרטיסים לא נטענו";
export const FILTER_WAIT_TEXT = "מסננים את הכרטיסים…";
export const TICKETS_DESCRIPTION =
  "כרטיסי המשחק והמנויים של מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: חיפוש לפי יריבה, עונה ומפעל";
