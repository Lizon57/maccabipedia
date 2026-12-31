// The competition page's words (T134).
import { formatNumber } from "../format";

export const SEASONS_TITLE = "עונה אחר עונה";

export const SEASON_COLUMNS = {
  season: "עונה",
  result: "הישג",
  titleGame: "משחק הזכייה",
} as const;

export const WON_TEXT = "זכייה";
export const ALL_SEASONS_LABEL = "כל העונות";
export const SEASONS_GROUP_LABEL = "אילו עונות להציג";

/** "זכיות (9)": the switch's second choice. */
export function wonSeasonsLabel(count: number): string {
  return `זכיות (${formatNumber(count)})`;
}

export function winsWord(count: number): string {
  return count === 1 ? "זכייה" : "זכיות";
}

/** "42 עונות, 1984/85 עד 2026/27", "עונה אחת, 1950/51". */
export function seasonsLine(count: number, first: string, last: string): string {
  const many = count === 1 ? "עונה אחת" : `${formatNumber(count)} עונות`;
  return `${many}, ${first === last ? first : `${first} עד ${last}`}`;
}

export function runnerUpText(count: number): string {
  return count === 1 ? "סגנות אחת" : `${formatNumber(count)} סגנויות`;
}

export function otherNamesText(names: readonly string[]): string {
  return `כולל גם: ${names.join(", ")}`;
}

/** After a title game decided by penalties. */
export const BY_PENALTIES = "בפנדלים";

/** "3:1 מול מכבי חיפה": the words between the score and the opponent. */
export const VERSUS = "מול";

/** The breadcrumb's way back to the list. */
export const COMPETITIONS_CRUMB = "מפעלים";
