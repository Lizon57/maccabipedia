// "דאבל ומעלה" (T113, T200): one rule for the cabinet, the titles' filter and the seasons page. Pure.
import type { CupName } from "../api/types";

/** A season of several titles has at least so many. */
export const TREBLE = 3;

export const isLeagueAndCup = (cups: readonly CupName[]): boolean =>
  cups.includes("plate") && cups.includes("state_cup");

/** One season's titles are a league and a State Cup, or three and more. */
export const isDouble = (cups: readonly CupName[]): boolean =>
  isLeagueAndCup(cups) || cups.length >= TREBLE;
