// The seasons portal's address (T09): the branch, the title and the decade. The only file that knows
// the parameter names; what is at its default (football, no title, the newest decade) is left out.
import type { Sport } from "../api/types";
import { SPORTS } from "../params";
import { firstValue, type QueryParams, readDecade, readOneOf } from "../query";

export type SeasonsAddress = {
  sport?: Sport;
  /** A competition's name (`גביע המדינה`) or `ANY_TITLE`: only the seasons that won it. */
  title?: string | null;
  /** `1990`; null or missing: the branch's newest, and with a title every year. */
  decade?: number | null;
  /** The oldest first (T200); the newest is the usual. */
  sort?: "old" | null;
};

/** The seasons that won anything. */
export const ANY_TITLE = "any";
/** The seasons of a double or more, and those that won nothing (T200). */
export const DOUBLE_TITLE = "double";
export const NO_TITLE = "none";

/** The address's query (Next's `searchParams`). An unknown value opens the default, never a 404;
 * only the model knows which titles a branch has. */
export function parseSeasonsAddress(params: QueryParams): Required<SeasonsAddress> {
  const text = (name: string) => firstValue(params, name);
  return {
    sport: readOneOf(SPORTS, text("sport")) ?? "football",
    title: text("title") || null,
    decade: readDecade(text("decade")),
    sort: readOneOf(["old"] as const, text("sort")),
  };
}

/** The query of an address (no `?`), in a fixed order. */
export function seasonsQuery({ sport, title, decade, sort }: SeasonsAddress): string {
  const query = new URLSearchParams();
  if (sport && sport !== "football") query.set("sport", sport);
  if (title) query.set("title", title);
  if (decade) query.set("decade", String(decade));
  if (sort) query.set("sort", sort);
  return query.toString();
}

/** The decade a season began in: 1990 for 1993/94. */
export const decadeOf = (startYear: number): number => startYear - (startYear % 10);
