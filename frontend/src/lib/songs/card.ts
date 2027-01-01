// What a song's tile says (T50, T54): its badge, the line under the name and the side's word.
import type { SongRow } from "@/lib/api/types";
import { scoreText } from "@/lib/format";
import { paths } from "@/lib/routes";
import { SONG_KIND_LABEL } from "@/lib/song/model";
import type { TileModel } from "@/lib/tile";
import { premiereText } from "./words";

export const UNKNOWN_SEASON_LABEL = "עונה לא ידועה";

/** What a filtered list already says of every song. */
export type Without = Partial<Record<"season" | "organisation", boolean>>;

export type SongTile = TileModel & {
  /** The still, or null: the treble clef on blue. */
  picture: string | null;
};

/** The premiere game and its score; with none, the kind and the season (an unknown one is left
 * out). */
function wordsOf({ premiere_game, kind, season }: SongRow, without: Without) {
  if (premiere_game !== null) {
    const { opponent, score, result } = premiere_game;
    const top = score === null ? null : [{ ltr: scoreText(score) }];
    return {
      line: [premiereText(opponent)],
      side: { top, foot: null, result: score === null ? null : result },
    };
  }
  const foot = without.season || season === null ? null : [{ ltr: season.label }];
  return { line: [SONG_KIND_LABEL[kind]], side: { top: null, foot } };
}

export function songTile(song: SongRow, picture: string | null, without: Without = {}): SongTile {
  const { id, name, organisation } = song;
  return {
    id,
    name,
    href: paths.song(id),
    badges: !without.organisation && organisation ? [organisation] : [],
    ...wordsOf(song, without),
    numbers: [],
    fact: null,
    picture,
  };
}
