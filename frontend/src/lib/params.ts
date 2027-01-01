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

const SEASON_SLUG_RE = /^\d{4}(-\d{2})?$/;

/** A season slug from a URL segment, in the API's shape (`1976-77`, `1937`). Else null. */
export function parseSeasonSlug(value: string): string | null {
  return SEASON_SLUG_RE.test(value) ? value : null;
}

/** A player ID from a URL segment: the same shape as a game ID. Else null. */
export function parsePlayerId(value: string): number | null {
  return parseGameId(value);
}

/** An opponent ID (the club's group ID) from a URL segment: the same shape as a game ID. Else null. */
export function parseOpponentId(value: string): number | null {
  return parseGameId(value);
}

/** A venue ID (the place's group ID) from a URL segment: the same shape as a game ID. Else null. */
export function parseVenueId(value: string): number | null {
  return parseGameId(value);
}

/** A competition ID (the group ID) from a URL segment: the same shape as a game ID. Else null. */
export function parseCompetitionId(value: string): number | null {
  return parseGameId(value);
}

/** A library item's ID from a URL segment: the same shape as a game ID. Else null. */
export function parseLibraryId(value: string): number | null {
  return parseGameId(value);
}

/** A song ID from a URL segment: the same shape as a game ID. Else null. */
export function parseSongId(value: string): number | null {
  return parseGameId(value);
}
