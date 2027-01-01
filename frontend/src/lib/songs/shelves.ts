// The shelves of the portal when nothing is filtered (T50): which songs each shows, in what order.
import type { SongKindName, SongRow } from "@/lib/api/types";
import type { SongsAddress } from "./filters";
import { seasonValue } from "./filters";

/** The id of a shelf's heading. */
export const shelfId = (key: string) => `shelf-${key}`;

/** Songs on a shelf, the premieres' too. */
export const SHELF_SIZE = 10;
/** A season counts as "new at the stands" once it has this many songs. */
export const NEW_SEASON_MIN = 5;

export type ShelfModel = {
  key: string;
  title: string;
  songs: SongRow[];
  /** The "כל השירים (N)" link: how many songs it opens and which filter; none for the premieres. */
  all: { count: number; address: SongsAddress } | null;
};

/** The songs with a picture first, each part in its own order. */
export function picturesFirst(rows: readonly SongRow[], hasPicture: (row: SongRow) => boolean) {
  return [...rows.filter(hasPicture), ...rows.filter((row) => !hasPicture(row))];
}

/** The newest season that has at least `NEW_SEASON_MIN` songs, its label; null when none has. */
export function newestFullSeason(rows: readonly SongRow[]): string | null {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.season !== null) counts.set(row.season.label, (counts.get(row.season.label) ?? 0) + 1);
  }
  // The rows are newest first, so the first season that is big enough is the newest.
  for (const row of rows) {
    if (row.season !== null && (counts.get(row.season.label) ?? 0) >= NEW_SEASON_MIN) {
      return row.season.label;
    }
  }
  return null;
}

/** One song per season first (the ones with a picture and a season, for variety), then the rest in
 * order. `rows` already has the songs with a picture first. */
function onePerSeason(rows: readonly SongRow[], hasPicture: (row: SongRow) => boolean): SongRow[] {
  const seen = new Set<string>();
  const first = rows.filter((row) => {
    if (!hasPicture(row) || row.season === null || seen.has(row.season.label)) return false;
    seen.add(row.season.label);
    return true;
  });
  return [...first, ...rows.filter((row) => !first.includes(row))];
}

const KIND_SHELVES: readonly { kind: SongKindName; title: string }[] = [
  { kind: "stands", title: "שירי יציע" },
  { kind: "player", title: "שירי שחקן" },
  { kind: "championship", title: "שירי אליפות" },
  { kind: "studio", title: "שירי אולפן" },
];

export function buildShelves(
  rows: readonly SongRow[],
  hasPicture: (row: SongRow) => boolean,
): ShelfModel[] {
  const shelves: ShelfModel[] = [];
  const season = newestFullSeason(rows);
  const fresh = season === null ? [] : rows.filter((row) => row.season?.label === season);
  if (season !== null) {
    shelves.push({
      key: "new",
      title: "חדשים ביציע",
      songs: picturesFirst(fresh, hasPicture).slice(0, SHELF_SIZE),
      all: { count: fresh.length, address: { season: seasonValue(season) } },
    });
  }
  // The first shelf's songs are not shown again below; its link still opens every song.
  const shown = new Set(shelves[0]?.songs.map((row) => row.id));
  for (const { kind, title } of KIND_SHELVES) {
    const ofKind = rows.filter((row) => row.kind === kind);
    const others = picturesFirst(
      ofKind.filter((row) => !shown.has(row.id)),
      hasPicture,
    );
    const songs = (kind === "player" ? onePerSeason(others, hasPicture) : others).slice(
      0,
      SHELF_SIZE,
    );
    shelves.push({ key: kind, title, songs, all: { count: ofKind.length, address: { kind } } });
  }
  const premieres = picturesFirst(
    rows.filter((row) => row.premiere_game !== null),
    hasPicture,
  );
  shelves.push({
    key: "premiere",
    title: "שירים עם משחק בכורה",
    songs: premieres.slice(0, SHELF_SIZE),
    all: null,
  });
  return shelves.filter((shelf) => shelf.songs.length > 0);
}
