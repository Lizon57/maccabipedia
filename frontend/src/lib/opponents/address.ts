// The opponents portal's address (T58): the branch, the filters, the order. The only file that knows
// the parameter names; what is at its default is left out. An unknown value is as if it was not
// there, never a 404; only the model knows which countries and decades a branch has.
import type { Sport } from "../api/types";
import { type FilterFields, filterAddress } from "../filter-panel";
import { SPORTS } from "../params";

export const KINDS = ["league", "cups", "international"] as const;
export const RECORDS = ["ahead", "behind", "even", "winless"] as const;
export const SORTS = ["games", "name", "last", "percent"] as const;
/** Every country but Israel. */
export const ABROAD = "abroad";
/** How many cards at first, and how many more each press adds. */
export const SHOWN_STEP = 30;

export type OpponentsKind = (typeof KINDS)[number];
export type OpponentsRecord = (typeof RECORDS)[number];
export type OpponentsSort = (typeof SORTS)[number];

export type OpponentsFilters = {
  sport: Sport;
  q: string;
  /** Only those met in the newest season. */
  season: boolean;
  kind: OpponentsKind | null;
  /** A country's name, or `ABROAD`. */
  country: string | null;
  record: OpponentsRecord | null;
  decade: number | null;
  sort: OpponentsSort;
  show: number;
};

/** What a link may ask for: a missing part is at its default. */
export type OpponentsAddress = Partial<OpponentsFilters>;

const PATH = "/opponents";

type Params = Readonly<Record<string, string | string[] | undefined>>;

export function parseOpponentsAddress(params: Params): OpponentsFilters {
  const first = (name: string): string => {
    const value = params[name];
    return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
  };
  const oneOf = <T extends string>(known: readonly T[], name: string): T | null =>
    known.find((each) => each === first(name)) ?? null;
  const decade = first("decade");
  const show = first("show");
  return {
    sport: oneOf(SPORTS, "sport") ?? "football",
    q: first("q"),
    season: first("season") === "now",
    kind: oneOf(KINDS, "kind"),
    country: first("country") || null,
    record: oneOf(RECORDS, "record"),
    decade: /^(19|20)\d0$/.test(decade) ? Number(decade) : null,
    sort: oneOf(SORTS, "sort") ?? "games",
    show: /^\d{1,4}$/.test(show) ? Math.max(SHOWN_STEP, Number(show)) : SHOWN_STEP,
  };
}

/** An address as the filter panel holds it. */
export function opponentsFields(address: OpponentsAddress): FilterFields {
  const { sport, q, season, kind, country, record, decade, sort, show } = address;
  return {
    sport: sport === undefined || sport === "football" ? "" : sport,
    q: q?.trim() ?? "",
    season: season ? "now" : "",
    kind: kind ?? "",
    country: country ?? "",
    record: record ?? "",
    decade: decade ? String(decade) : "",
    sort: sort === undefined || sort === "games" ? "" : sort,
    show: show !== undefined && show > SHOWN_STEP ? String(show) : "",
  };
}

export const opponentsPath = (address: OpponentsAddress): string =>
  filterAddress(PATH, opponentsFields(address));
export const OPPONENTS_PATH = PATH;
