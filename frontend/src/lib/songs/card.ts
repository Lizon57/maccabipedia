// What a song's tile says (T50, T54): its badge, and the line under the name.
import type { SongRow } from "@/lib/api/types";
import { paths } from "@/lib/routes";
import { SONG_KIND_LABEL } from "@/lib/song/model";
import { dotted, type TileModel, type Words } from "@/lib/tile";
import { premiereText } from "./words";

export const UNKNOWN_SEASON_LABEL = "עונה לא ידועה";

/** What a filtered list already says of every song. */
export type Without = Partial<Record<"season" | "organisation", boolean>>;

export type SongTile = TileModel & {
  /** The still, or null: the treble clef on blue. */
  picture: string | null;
};

/** The premiere game; with none, the kind and the season (an unknown one is left out). */
function lineOf({ premiere_game, kind, season }: SongRow, without: Without): Words {
  if (premiere_game !== null) {
    const { opponent, score } = premiere_game;
    return premiereText(opponent, score);
  }
  return dotted([
    [SONG_KIND_LABEL[kind]],
    ...(without.season || season === null ? [] : [[{ ltr: season.label }]]),
  ]);
}

export function songTile(song: SongRow, picture: string | null, without: Without = {}): SongTile {
  const { id, name, organisation } = song;
  return {
    id,
    name,
    href: paths.song(id),
    badges: !without.organisation && organisation ? [organisation] : [],
    line: lineOf(song, without),
    numbers: [],
    fact: null,
    picture,
  };
}
