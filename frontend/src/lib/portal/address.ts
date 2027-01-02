// The address of a portal with a filter panel (opponents T58, venues T146): the branch, the search,
// the filters, the order. What is at its default is left out. Every page can lead to a portal, so this
// file is in every page's scripts: names only, no words (T149); reading one is in `filters.ts`.
import type { Sport } from "../api/types";
import { type FilterFields, filterAddress } from "./filter-panel";
import type { FilterValues } from "./filters";

/** The filters' names, in the order of the address. */
export const FILTER_NAMES = ["when", "kind", "record", "country", "place", "times", "big"] as const;
export type FilterName = (typeof FILTER_NAMES)[number];

export const SORTS = ["games", "name", "last", "percent"] as const;
export type PortalSort = (typeof SORTS)[number];
/** How many cards at first, and how many more each press adds. */
export const SHOWN_STEP = 30;

export type PortalFilters = FilterValues & {
  sport: Sport;
  q: string;
  sort: PortalSort;
  show: number;
};

/** What a link may ask for: a missing part is at its default. */
export type PortalAddress = Partial<PortalFilters>;

/** A filter's text in the address, "" when nothing is chosen. */
export const filterText = (name: FilterName, values: Partial<FilterValues>): string =>
  String(values[name] ?? "");

/** An address as the filter panel holds it. */
export function portalFields(
  address: Omit<PortalAddress, "sort"> & { sort?: string | null },
): FilterFields {
  const { sport = "football", q = "", show = SHOWN_STEP } = address;
  const sort = address.sort ?? "games";
  return {
    sport: sport === "football" ? "" : sport,
    q: q.trim(),
    ...Object.fromEntries(FILTER_NAMES.map((name) => [name, filterText(name, address)])),
    sort: sort === "games" ? "" : sort,
    show: show > SHOWN_STEP ? String(show) : "",
  };
}

export const portalAddress = (path: string, address: Parameters<typeof portalFields>[0]): string =>
  filterAddress(path, portalFields(address));
