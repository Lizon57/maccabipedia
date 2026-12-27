// The player page's "from the stand and the album" section (T51), as data: the song tile, and the
// sticker and photo tiles. A tile with nothing is left out (never "(בקרוב)", never 0), and a page
// with no tile has no section. Words come from `labels.ts`.
import type { PlayerPage } from "../api/types";
import {
  ALBUM_TITLE,
  PHOTOS_TILE_NAME,
  playerSongLabel,
  SONG_BASED_ON,
  SONG_BASED_ON_SONG,
  SONG_OF,
  STICKERS_TILE_NAME,
} from "../labels";
import { paths } from "../routes";
import { stillOf } from "../songs/stills";

/** A piece of the song's muted line. A name or a performer may be Latin: it is isolated (`name`),
 * and the season reads left to right. */
export type LinePart = { kind: "text" | "name" | "quoted" | "season"; text: string };

export type SongTile = {
  href: string;
  /** "שיר השחקן", or "שיר השחקן · 1 מתוך 3". */
  label: string;
  name: string;
  /** "לפי ״X״ של Y · 2012/13", whatever of it is known; null when none is. */
  line: LinePart[] | null;
  /** The address of the song's still, or null: the treble clef. */
  still: string | null;
};

export type AlbumTile = { kind: "sticker" | "photo"; name: string; count: number };

export type AlbumModel = { title: string; song: SongTile | null; tiles: AlbumTile[] };

const SEPARATOR: LinePart = { kind: "text", text: " · " };
const text = (value: string): LinePart => ({ kind: "text", text: value });
const name = (value: string): LinePart => ({ kind: "name", text: value });
/** The tune's name: drawn with its two quote marks in one box (`song-tile.tsx`), so a long name
 * wraps inside them and the marks never stand alone at a line's end. */
const quoted = (value: string): LinePart => ({ kind: "quoted", text: value });

/** The tune the song is sung to: `לפי ״X״ של Y`, `לפי ״X״`, `לפי שיר של Y`, or nothing. */
function tuneOf(original: string | null, performer: string | null): LinePart[] {
  if (original !== null && performer !== null) {
    return [text(`${SONG_BASED_ON} `), quoted(original), text(` ${SONG_OF} `), name(performer)];
  }
  if (original !== null) return [text(`${SONG_BASED_ON} `), quoted(original)];
  if (performer !== null) return [text(`${SONG_BASED_ON_SONG} `), name(performer)];
  return [];
}

/** The muted line: the tune, then the season, joined by a dot; null with neither. */
export function songLine(song: NonNullable<PlayerPage["song"]>): LinePart[] | null {
  const parts: LinePart[][] = [tuneOf(song.original_name, song.original_performer)];
  if (song.season !== null) parts.push([{ kind: "season", text: song.season }]);
  const known = parts.filter((part) => part.length > 0);
  if (known.length === 0) return null;
  return known.flatMap((part, i) => (i === 0 ? part : [SEPARATOR, ...part]));
}

/** The words of a line without its marks, as a reader hears them. */
export function lineText(line: LinePart[]): string {
  return line.map((part) => (part.kind === "quoted" ? `״${part.text}״` : part.text)).join("");
}

function titleOf(hasSong: boolean, hasTiles: boolean): string {
  if (hasSong) return hasTiles ? ALBUM_TITLE.both : ALBUM_TITLE.song;
  return ALBUM_TITLE.album;
}

/** The section of one player, or null when he has no song and no album number. */
export function albumModel(page: Pick<PlayerPage, "song" | "album">): AlbumModel | null {
  const { song, album } = page;
  const tiles: AlbumTile[] = [];
  if (album.stickers > 0)
    tiles.push({ kind: "sticker", name: STICKERS_TILE_NAME, count: album.stickers });
  if (album.photos > 0) tiles.push({ kind: "photo", name: PHOTOS_TILE_NAME, count: album.photos });
  if (song === null && tiles.length === 0) return null;
  return {
    title: titleOf(song !== null, tiles.length > 0),
    song:
      song === null
        ? null
        : {
            href: paths.song(song.id),
            label: playerSongLabel(song.count),
            name: song.name,
            line: songLine(song),
            still: stillOf(song.youtube_id),
          },
    tiles,
  };
}
