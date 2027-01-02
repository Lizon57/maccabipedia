// The filters a portal can have (T149), each defined once: how its text in the address is read, and its
// words. No rows here: what a filter picks is in `rules.ts`, for lists the web server filters itself.
// A new filter: its name in `address.ts`, an object here, its rule in `rules.ts`. Not for the browser:
// the words would be in every page's scripts.
import {
  decadeText,
  PORTAL_ABROAD,
  PORTAL_BIG,
  PORTAL_BIG_LABEL,
  PORTAL_COUNTRY,
  PORTAL_KIND,
  PORTAL_KIND_LABEL,
  PORTAL_PLACE,
  PORTAL_PLACE_LABEL,
  PORTAL_RECORD,
  PORTAL_RECORD_LABEL,
  PORTAL_TIMES,
  PORTAL_TIMES_LABEL,
  PORTAL_WHEN,
  type PortalWords,
} from "../labels";
import { SPORTS } from "../params";
import { firstValue, type QueryParams, readDecade, readOneOf, readShown } from "../query";
import { FILTER_NAMES, type FilterName, type PortalFilters, SHOWN_STEP, SORTS } from "./address";

export const PLACES = ["home", "away", "neutral"] as const;
export const KINDS = ["league", "cups", "international"] as const;
export const RECORDS = ["ahead", "behind", "even", "winless", "unbeaten"] as const;
export const TIMES = ["once", "few", "many", "most"] as const;
export const BIG_MOMENTS = ["final", "title"] as const;
export const ISRAEL = "ישראל";
/** Every country but Israel. */
export const ABROAD = "abroad";

export type Filter<T> = {
  /** Over its choices; null: they name themselves. */
  title: string | null;
  /** The value of a text in the address; null for an unknown one. */
  read(text: string): T | null;
  /** What a value is called, in the panel and on its chip. */
  label(value: T, words: Pick<PortalWords, "thisSeason">): string;
};

/** A filter of a few known values. */
const oneOf = <T extends string>(
  title: string,
  known: readonly T[],
  labels: Readonly<Record<T, string>>,
): Filter<T> => ({
  title,
  read: (text) => readOneOf(known, text),
  label: (value) => labels[value],
});

/** A decade's first year, or `now`: those with a game in the newest season. */
const when: Filter<"now" | number> = {
  title: PORTAL_WHEN,
  read: (text) => (text === "now" ? "now" : readDecade(text)),
  label: (value, words) => (value === "now" ? words.thisSeason : decadeText(value)),
};

/** A country's name, or `ABROAD`. Only the list knows which it has. */
const country: Filter<string> = {
  title: PORTAL_COUNTRY,
  read: (text) => text || null,
  label: (value) => (value === ABROAD ? PORTAL_ABROAD : value),
};

/** By their names in the address. */
export const FILTERS = {
  when,
  kind: oneOf(PORTAL_KIND, KINDS, PORTAL_KIND_LABEL),
  record: oneOf(PORTAL_RECORD, RECORDS, PORTAL_RECORD_LABEL),
  country,
  /** What Maccabi played with them, or there. */
  place: oneOf(PORTAL_PLACE, PLACES, PORTAL_PLACE_LABEL),
  times: oneOf(PORTAL_TIMES, TIMES, PORTAL_TIMES_LABEL),
  big: oneOf(PORTAL_BIG, BIG_MOMENTS, PORTAL_BIG_LABEL),
} satisfies Record<FilterName, unknown>;

export type FilterValue<N extends FilterName> =
  (typeof FILTERS)[N] extends Filter<infer T> ? T : never;
/** What is chosen of each; null: nothing. */
export type FilterValues = { [N in FilterName]: FilterValue<N> | null };

const ofEach = (part: (name: FilterName) => unknown) =>
  Object.fromEntries(FILTER_NAMES.map((name) => [name, part(name)])) as FilterValues;

export const NO_FILTERS = ofEach(() => null);

/** What an address asks for. An unknown value is as if it was not there, never a 404; only the model
 * knows which countries, places and decades a branch has. */
export function parsePortalAddress(params: QueryParams): PortalFilters {
  const text = (name: string) => firstValue(params, name);
  return {
    sport: readOneOf(SPORTS, text("sport")) ?? "football",
    q: text("q"),
    ...ofEach((name) => FILTERS[name].read(text(name))),
    sort: readOneOf(SORTS, text("sort")) ?? "games",
    show: readShown(text("show"), SHOWN_STEP),
  };
}

/** What the chosen value of a filter is called; "" when nothing is chosen. */
export function filterLabel<N extends FilterName>(
  name: N,
  values: Partial<FilterValues>,
  words: PortalWords,
): string {
  type Value = NonNullable<Partial<FilterValues>[N]>;
  // A name and its value belong together, which TypeScript cannot follow through the table.
  const { label } = FILTERS[name] as unknown as Filter<Value>;
  const value = values[name];
  return value === null || value === undefined ? "" : label(value, words);
}
