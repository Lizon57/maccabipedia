// The pictures the song pages show (T49): the wiki's file name (as the API sends it) to our copy in
// outside storage (`songs/covers/`), the wiki's version (480px wide at most), fetched once. A name not
// in the table is left out of the page.
import { pictureUrl } from "@/lib/pictures";

export type SongPicture = { src: string; width: number; height: number; alt: string };

export const SONG_PICTURES: Readonly<Record<string, Omit<SongPicture, "src"> & { name: string }>> =
  {
    "איציק זוהר והמכביסטים צהוב עולה זה מכבי 95-96.jpg": {
      name: "songs/covers/cd-yellow-rises-1995-96.webp",
      width: 300,
      height: 300,
      alt: "עטיפת הדיסק צהוב עולה זה מכבי, איציק זוהר והמכביסטים",
    },
  };

/** A file name as the wiki writes it: no "קובץ:" or "File:" in front, spaces for underscores. */
function fileKey(fileName: string): string {
  return fileName
    .replace(/^(קובץ|File):/i, "")
    .replaceAll("_", " ")
    .trim();
}

export function songPicture(fileName: string | null): SongPicture | null {
  const held = fileName === null ? undefined : SONG_PICTURES[fileKey(fileName)];
  if (held === undefined) return null;
  const { name, ...picture } = held;
  const src = pictureUrl(name);
  return src === null ? null : { src, ...picture };
}
