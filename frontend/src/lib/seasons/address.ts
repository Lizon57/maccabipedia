// The seasons portal's address (T09): the branch, the title and the decade. The only file that knows
// the parameter names; what is at its default (football, no title, the newest decade) is left out.
import type { Sport } from "../api/types";
import { SPORTS } from "../params";

export type SeasonsAddress = {
  sport?: Sport;
  /** A competition's name (`גביע המדינה`) or `ANY_TITLE`: only the seasons that won it. */
  title?: string | null;
  /** `1990`; null or missing: the branch's newest, and with a title every year. */
  decade?: number | null;
};

/** The seasons that won anything. */
export const ANY_TITLE = "any";

type Params = Readonly<Record<string, string | string[] | undefined>>;

/** The address's query (Next's `searchParams`). An unknown value opens the default, never a 404;
 * only the model knows which titles a branch has. */
export function parseSeasonsAddress(params: Params): Required<SeasonsAddress> {
  const first = (name: string): string => {
    const value = params[name];
    return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
  };
  const decade = first("decade");
  return {
    sport: SPORTS.find((known) => known === first("sport")) ?? "football",
    title: first("title") || null,
    decade: /^(19|20)\d0$/.test(decade) ? Number(decade) : null,
  };
}

/** The query of an address (no `?`), in a fixed order. */
export function seasonsQuery({ sport, title, decade }: SeasonsAddress): string {
  const query = new URLSearchParams();
  if (sport && sport !== "football") query.set("sport", sport);
  if (title) query.set("title", title);
  if (decade) query.set("decade", String(decade));
  return query.toString();
}

/** The decade a season began in: 1990 for 1993/94. */
export const decadeOf = (startYear: number): number => startYear - (startYear % 10);
