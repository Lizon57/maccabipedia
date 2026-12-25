// Song rows for the portal's tests: invented names, the fields the portal reads.
import type { SongRow } from "@/lib/api/types";
import { searchKey } from "@/lib/search-key";

let next = 1;

export function row(
  fields: Partial<Omit<SongRow, "season">> & { season?: string | null } = {},
): SongRow {
  const id = fields.id ?? next++;
  const name = fields.name ?? `שיר ${id}`;
  const { season = null, ...rest } = fields;
  return {
    id,
    name,
    sport: "football",
    kind: "stands",
    season: season === null ? null : { label: season, slug: season.replace("/", "-") },
    organisation: null,
    youtube_id: null,
    has_premiere_game: false,
    search: searchKey(name),
    ...rest,
  };
}
