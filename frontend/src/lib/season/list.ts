// A sport's seasons in order, for the menu and for a season page's previous / next links.
// Neighbours come from this list, never from arithmetic on the label (T12: `YYYY`, `1966/68`).
import { cache } from "react";
import { ApiError, listSeasons } from "../api/client";
import type { SeasonRef, SeasonSummary, Sport } from "../api/types";

/** The sport's seasons, or null when the API cannot be reached: the shell never fails. */
export async function fetchSeasonList(sport: Sport): Promise<SeasonSummary[] | null> {
  try {
    return await listSeasons(sport);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.error(
      `seasons list (${sport}) failed: ${error.message} ${error.url} ${error.bodyStart}`,
    );
    return null;
  }
}

/** Once per request: the layout and the page share one call per sport. */
export const loadSeasonList = cache(fetchSeasonList);

/** The newest `count` seasons, newest first. */
export function latestSeasons(list: readonly SeasonSummary[], count = 4): SeasonRef[] {
  return list
    .slice(-count)
    .reverse()
    .map((summary) => summary.season);
}

/** The seasons before and after `slug` in the list, or null at an end (or if it is unlisted). */
export function adjacentSeasons(
  list: readonly SeasonSummary[],
  slug: string,
): { previous: SeasonRef | null; next: SeasonRef | null } {
  const index = list.findIndex((summary) => summary.season.slug === slug);
  if (index === -1) return { previous: null, next: null };
  return {
    previous: list[index - 1]?.season ?? null,
    next: list[index + 1]?.season ?? null,
  };
}
