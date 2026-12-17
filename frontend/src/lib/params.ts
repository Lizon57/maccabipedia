import type { Sport } from "./api/types";

export const SPORTS = ["football", "basketball", "volleyball"] as const satisfies readonly Sport[];

// Compile-time check: fails tsc when the API adds a sport that SPORTS lacks.
type MissingSports = Exclude<Sport, (typeof SPORTS)[number]>;
const _sportsCoverEverySport: [MissingSports] extends [never] ? true : never = true;
void _sportsCoverEverySport;

export function parseSport(value: string): Sport | null {
  return (SPORTS as readonly string[]).includes(value) ? (value as Sport) : null;
}

/** Same as the backend SEASON_SLUG_PATTERN. */
export const SEASON_SLUG_RE = /^\d{4}(-\d{2})?$/;

export function isSeasonSlug(value: string): boolean {
  return SEASON_SLUG_RE.test(value);
}
