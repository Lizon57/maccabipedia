// What each filter picks of a portal's rows and which values it offers (T149), for a list the web
// server holds whole. A filter that needs a field of one portal only has its rule in that portal's
// model (the venues' place). Pure.
import type { GamesRow } from "../api/types";
import type { FilterName } from "./address";
import type { FilterGroup } from "./filter-panel";
import { ABROAD, type FilterValue, type FilterValues, ISRAEL, KINDS, RECORDS } from "./filters";

/** A filter as a portal lists it. */
export type PortalFilter<Row extends GamesRow> = {
  name: FilterName;
  look: FilterGroup["look"];
  /** The row passes what is chosen; everything passes a filter with nothing chosen. */
  passes(row: Row, chosen: FilterValues): boolean;
  /** Its values among a branch's rows, in order. Another one in the address is not known. */
  choices(rows: readonly Row[]): Partial<FilterValues>[];
};

export function portalFilter<Row extends GamesRow, N extends FilterName>(
  name: N,
  look: FilterGroup["look"],
  valuesOf: (rows: readonly Row[]) => readonly FilterValue<N>[],
  matches: (row: Row, value: FilterValue<N>) => boolean,
): PortalFilter<Row> {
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
};

export const SEASON_FILTER = portalFilter<GamesRow, "season">(
  "season",
  "options",
  () => ["now"],
  (row) => row.this_season,
);

export const KIND_FILTER = portalFilter<GamesRow, "kind">(
  "kind",
  "options",
  () => KINDS,
  (row, kind) => KIND_OF[kind].some((each) => row.kinds.includes(each)),
);

export const COUNTRY_FILTER = portalFilter<GamesRow, "country">(
  "country",
  "list",
  countriesOf,
  ({ country }, asked) =>
    asked === ABROAD ? country !== null && country !== ISRAEL : country === asked,
);

export const RECORD_FILTER = portalFilter<GamesRow, "record">(
  "record",
  "options",
  () => RECORDS,
  (row, record) => RECORD_OF[record](row.record),
);

export const DECADE_FILTER = portalFilter<GamesRow, "decade">(
  "decade",
  "tiles",
  (rows) => [...new Set(rows.flatMap((row) => row.decades))].sort((a, b) => b - a),
  (row, decade) => row.decades.includes(decade),
);
