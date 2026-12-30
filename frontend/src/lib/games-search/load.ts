// The search's answer for an address (T13). A value of the right form that the branch lacks (an ID
// or a season) makes the API answer 404: it is asked once more with the five named filters left out,
// which is what the page then shows as chosen.
import type { GameSearch, Sport } from "../api/types";
import type { GamesFilters } from "./address";
import { apiQuery, withoutNamed } from "./filters";

type Ask = (sport: Sport, query: string) => Promise<GameSearch | null>;

export async function loadSearch(
  filters: GamesFilters,
  ask: Ask,
): Promise<{ filters: GamesFilters; found: GameSearch }> {
  const found = await ask(filters.sport, apiQuery(filters));
  if (found !== null) return { filters, found };
  const left = withoutNamed(filters);
  const rest = await ask(left.sport, apiQuery(left));
  if (rest === null) throw new Error(`the game search of ${left.sport} answered 404`);
  return { filters: left, found: rest };
}
