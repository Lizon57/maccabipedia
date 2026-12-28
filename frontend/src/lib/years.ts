import { PERIOD_UNTIL_NOW } from "./labels";

/** `ltr`: all digits, read left to right; "2019–היום" is not. */
export type Years = { text: string; ltr: boolean };

/** "1971–1988", "1999", "2014–היום": the years of a player at Maccabi. */
export function yearsOf(first: number, last: number, current: boolean): Years {
  if (current) return { text: `${first}–${PERIOD_UNTIL_NOW}`, ltr: false };
  return { text: first === last ? String(first) : `${first}–${last}`, ltr: true };
}
