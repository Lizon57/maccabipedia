import type { Sport } from "./api/types";

export const SPORTS = ["football", "basketball", "volleyball"] as const satisfies readonly Sport[];

// Compile-time check: fails tsc when the API adds a sport that SPORTS lacks.
type MissingSports = Exclude<Sport, (typeof SPORTS)[number]>;
const _sportsCoverEverySport: [MissingSports] extends [never] ? true : never = true;
void _sportsCoverEverySport;

export function parseSport(value: string): Sport | null {
  return (SPORTS as readonly string[]).includes(value) ? (value as Sport) : null;
}

const GAME_ID_RE = /^[1-9]\d{0,15}$/;

/** A game ID from a URL segment: digits only, no leading zero, a safe integer. Else null. */
export function parseGameId(value: string): number | null {
  if (!GAME_ID_RE.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}
