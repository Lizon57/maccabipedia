import type { Sport } from "./api/types";

export const SPORTS = ["football", "basketball", "volleyball"] as const satisfies readonly Sport[];

// Compile-time check: fails tsc when the API adds a sport that SPORTS lacks.
type MissingSports = Exclude<Sport, (typeof SPORTS)[number]>;
const _sportsCoverEverySport: [MissingSports] extends [never] ? true : never = true;
void _sportsCoverEverySport;
