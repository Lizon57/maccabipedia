// What a song card says (T50, T51 reuses it): the badges on the picture, and the line under the name.
import type { SongRow } from "@/lib/api/types";
import { SPORT_LABEL } from "@/lib/labels";
import { SONG_KIND_LABEL } from "@/lib/song/model";

export const UNKNOWN_SEASON_LABEL = "עונה לא ידועה";

export type CardFacts = {
  /** The badges on the picture; an unknown season or organisation has none (owner, 2026-12-25). */
  season: string | null;
  sport: string;
  organisation: string | null;
  /** The line under the name. */
  kind: string;
};

export function cardFacts(song: SongRow): CardFacts {
  return {
    season: song.season?.label ?? null,
    sport: SPORT_LABEL[song.sport],
    organisation: song.organisation || null,
    kind: SONG_KIND_LABEL[song.kind],
  };
}
