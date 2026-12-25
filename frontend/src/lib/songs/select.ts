// Which songs a set of filters picks, and the counts beside the chips (T50). The rows come from the
// API newest first, unknown season last, and every list here keeps that order.
import type { SongKindName, SongRow, Sport } from "@/lib/api/types";
import { SPORTS } from "@/lib/params";
import { searchKey } from "@/lib/search-key";
import { type Filters, KINDS, seasonValue } from "./filters";

export type SongCounts = {
  kind: Readonly<Record<SongKindName, number>>;
  sport: Readonly<Record<Sport, number>>;
};

export type Selection = {
  /** Every song the filters pick, in the rows' order. */
  matches: SongRow[];
  /** Each chip's number: the songs the OTHER filters pick, so a press shows what it would give. */
  counts: SongCounts;
};

type Skip = "kind" | "sport" | null;

function matches(row: SongRow, filters: Filters, skip: Skip): boolean {
  if (skip !== "kind" && filters.kind !== null && row.kind !== filters.kind) return false;
  if (skip !== "sport" && filters.sport !== null && row.sport !== filters.sport) return false;
  if (filters.season !== null && seasonValue(row.season?.label ?? null) !== filters.season) {
    return false;
  }
  if (filters.org !== null) {
    if (row.organisation === null || searchKey(row.organisation) !== searchKey(filters.org)) {
      return false;
    }
  }
  if (filters.q !== "") {
    const key = searchKey(filters.q);
    if (key !== "" && !row.search.includes(key)) return false;
  }
  return true;
}

function countBy<K extends string>(
  rows: readonly SongRow[],
  keys: readonly K[],
  of: (row: SongRow) => K,
): Record<K, number> {
  const counts = Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
  for (const row of rows) counts[of(row)] += 1;
  return counts;
}

export function selectSongs(rows: readonly SongRow[], filters: Filters): Selection {
  const found = filters.invalid ? [] : rows.filter((row) => matches(row, filters, null));
  const withoutKind = rows.filter((row) => matches(row, filters, "kind"));
  const withoutSport = rows.filter((row) => matches(row, filters, "sport"));
  return {
    matches: found,
    counts: {
      kind: countBy(withoutKind, KINDS, (row) => row.kind),
      sport: countBy(withoutSport, SPORTS, (row) => row.sport),
    },
  };
}

export type SeasonOption = { value: string; label: string };

/** The seasons that have songs, newest first, then "עונה לא ידועה" when some song has none. */
export function seasonOptions(rows: readonly SongRow[], unknownLabel: string): SeasonOption[] {
  const seen = new Set<string>();
  const options: SeasonOption[] = [];
  let unknown = false;
  for (const row of rows) {
    if (row.season === null) {
      unknown = true;
      continue;
    }
    const value = seasonValue(row.season.label);
    if (seen.has(value)) continue;
    seen.add(value);
    options.push({ value, label: row.season.label });
  }
  if (unknown) options.push({ value: seasonValue(null), label: unknownLabel });
  return options;
}

/** The organisations, one name each (spellings that differ only by quotes are one), in order. */
export function organisationOptions(rows: readonly SongRow[]): string[] {
  const byKey = new Map<string, string>();
  for (const row of rows) {
    if (row.organisation === null) continue;
    const key = searchKey(row.organisation);
    if (!byKey.has(key)) byKey.set(key, row.organisation);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "he"));
}
