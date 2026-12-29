// The address of a portal with a filter panel (opponents T58, venues T146): the branch, the filters,
// the order. The only file that knows the parameter names; what is at its default is left out. An
// unknown value is as if it was not there, never a 404; only the model knows which countries, places
// and decades a branch has.
import type { Sport } from "./api/types";
import { type FilterFields, filterAddress } from "./filter-panel";
import { SPORTS } from "./params";

export const PLACES = ["home", "away", "neutral"] as const;
export const KINDS = ["league", "cups", "international"] as const;
export const RECORDS = ["ahead", "behind", "even", "winless"] as const;
export const SORTS = ["games", "name", "last", "percent"] as const;
/** Every country but Israel. */
export const ABROAD = "abroad";
/** How many cards at first, and how many more each press adds. */
export const SHOWN_STEP = 30;

export type PortalPlace = (typeof PLACES)[number];
export type PortalKind = (typeof KINDS)[number];
export type PortalRecord = (typeof RECORDS)[number];
export type PortalSort = (typeof SORTS)[number];

export type PortalFilters = {
  sport: Sport;
  q: string;
  /** Only those with a game in the newest season. */
  season: boolean;
  /** What Maccabi played there; only a portal of places has it. */
  place: PortalPlace | null;
  kind: PortalKind | null;
  /** A country's name, or `ABROAD`. */
  country: string | null;
  record: PortalRecord | null;
  decade: number | null;
  sort: PortalSort;
  show: number;
};

/** What a link may ask for: a missing part is at its default. */
export type PortalAddress = Partial<PortalFilters>;

type Params = Readonly<Record<string, string | string[] | undefined>>;

export function parsePortalAddress(params: Params): PortalFilters {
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
    place: oneOf(PLACES, "place"),
    kind: oneOf(KINDS, "kind"),
    country: first("country") || null,
    record: oneOf(RECORDS, "record"),
    decade: /^(19|20)\d0$/.test(decade) ? Number(decade) : null,
    sort: oneOf(SORTS, "sort") ?? "games",
    show: /^\d{1,4}$/.test(show) ? Math.max(SHOWN_STEP, Number(show)) : SHOWN_STEP,
  };
}

/** An address as the filter panel holds it. */
export function portalFields(address: PortalAddress): FilterFields {
  const { sport, q, season, place, kind, country, record, decade, sort, show } = address;
  return {
    sport: sport === undefined || sport === "football" ? "" : sport,
    q: q?.trim() ?? "",
    season: season ? "now" : "",
    place: place ?? "",
    kind: kind ?? "",
    country: country ?? "",
    record: record ?? "",
    decade: decade ? String(decade) : "",
    sort: sort === undefined || sort === "games" ? "" : sort,
    show: show !== undefined && show > SHOWN_STEP ? String(show) : "",
  };
}

export const portalAddress = (path: string, address: PortalAddress): string =>
  filterAddress(path, portalFields(address));
