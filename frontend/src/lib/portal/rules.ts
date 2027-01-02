// What each filter picks of a portal's rows and which values it offers (T149), for a list the web
// server holds whole. Every portal has the same filters in the same order (D225). Pure.
import type { GamesRow } from "../api/types";
import type { FilterName } from "./address";
import type { FilterGroup } from "./filter-panel";
import {
  ABROAD,
  BIG_MOMENTS,
  type FilterValue,
  type FilterValues,
  ISRAEL,
  KINDS,
  PLACES,
  RECORDS,
  TIMES,
} from "./filters";

export type PortalFilter = {
  name: FilterName;
  look: FilterGroup["look"];
  /** The row passes what is chosen; everything passes a filter with nothing chosen. */
  passes(row: GamesRow, chosen: FilterValues): boolean;
  /** Its values among a branch's rows, in order. Another one in the address is not known. */
  choices(rows: readonly GamesRow[]): Partial<FilterValues>[];
};

function portalFilter<N extends FilterName>(
  name: N,
  look: FilterGroup["look"],
  valuesOf: (rows: readonly GamesRow[]) => readonly FilterValue<N>[],
  matches: (row: GamesRow, value: FilterValue<N>) => boolean,
): PortalFilter {
  return {
    name,
    look,
    passes: (row, chosen) => {
      const value = chosen[name] as FilterValue<N> | null;
      return value === null || matches(row, value);
    },
    choices: (rows) => valuesOf(rows).map((value) => ({ [name]: value })),
  };
}

/** Under this share of rows with a known country, the filter would hide most of them. */
const COUNTRIES_KNOWN = 0.6;

const hebrew = new Intl.Collator("he");

/** Israel, everything abroad, and each country by the alphabet; none when most rows have no known
 * one. */
function countriesOf(rows: readonly GamesRow[]): string[] {
  const known = rows.flatMap((row) => row.country ?? []);
  if (known.length < rows.length * COUNTRIES_KNOWN) return [];
  const countries = new Set(known);
  const others = [...countries].filter((each) => each !== ISRAEL).sort(hebrew.compare);
  return [
    ...(countries.has(ISRAEL) ? [ISRAEL] : []),
    ...(others.length > 0 ? [ABROAD, ...others] : []),
  ];
}

const KIND_OF: Record<FilterValue<"kind">, readonly GamesRow["kinds"][number][]> = {
  league: ["league"],
  // the super cup and the Toto cup are cups too
  cups: ["cup", "other"],
  international: ["international"],
};

const RECORD_OF: Record<FilterValue<"record">, (record: GamesRow["record"]) => boolean> = {
  ahead: ({ wins, losses }) => wins > losses,
  behind: ({ wins, losses }) => wins < losses,
  even: ({ wins, losses }) => wins === losses,
  winless: ({ wins }) => wins === 0,
  // a loss or a win that nobody recorded is neither
  unbeaten: ({ games, losses, no_result }) => losses === 0 && games > no_result,
};

const TIMES_OF: Record<FilterValue<"times">, (games: number) => boolean> = {
  once: (games) => games === 1,
  few: (games) => games >= 2 && games <= 10,
  many: (games) => games >= 11 && games <= 50,
  most: (games) => games > 50,
};

const WHEN = portalFilter(
  "when",
  "tiles",
  (rows) => {
    const decades = [...new Set(rows.flatMap((row) => row.decades))].sort((a, b) => b - a);
    return rows.some((row) => row.this_season) ? ["now" as const, ...decades] : decades;
  },
  (row, when) => (when === "now" ? row.this_season : row.decades.includes(when)),
);

const KIND = portalFilter(
  "kind",
  "options",
  () => KINDS,
  (row, kind) => KIND_OF[kind].some((each) => row.kinds.includes(each)),
);

const RECORD = portalFilter(
  "record",
  "options",
  () => RECORDS,
  (row, record) => RECORD_OF[record](row.record),
);

const COUNTRY = portalFilter("country", "list", countriesOf, ({ country }, asked) =>
  asked === ABROAD ? country !== null && country !== ISRAEL : country === asked,
);

const PLACE = portalFilter(
  "place",
  "options",
  () => PLACES,
  (row, place) => row.places.includes(place),
);

const TIMES_MET = portalFilter(
  "times",
  "options",
  () => TIMES,
  (row, times) => TIMES_OF[times](row.record.games),
);

const BIG = portalFilter(
  "big",
  "options",
  () => BIG_MOMENTS,
  (row, moment) => row.big_moments.includes(moment),
);

/** Those that stand open, four at most (the owner), then those under "עוד סינונים". */
export const OPEN_FILTERS: readonly PortalFilter[] = [WHEN, KIND, RECORD, COUNTRY];
export const MORE_FILTERS: readonly PortalFilter[] = [PLACE, TIMES_MET, BIG];
export const PORTAL_FILTERS: readonly PortalFilter[] = [...OPEN_FILTERS, ...MORE_FILTERS];
