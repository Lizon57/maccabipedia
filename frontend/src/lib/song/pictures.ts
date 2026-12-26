// The pictures the song pages show (T49): the wiki's file name (as the API sends it) to our copy in
// `public/songs/`. Until T53 moves the pictures to outside storage, each is the wiki's version
// (480px wide at most), fetched once. A name not in the table is left out of the page.
import { pictureUrl } from "@/lib/pictures";

export type SongPicture = { src: string; width: number; height: number; alt: string };

export const SONG_PICTURES: Readonly<Record<string, SongPicture>> = {
  "איציק זוהר והמכביסטים צהוב עולה זה מכבי 95-96.jpg": {
    src: pictureUrl("covers/cd-yellow-rises-1995-96.webp"),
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
  if (fileName === null) return null;
  return SONG_PICTURES[fileKey(fileName)] ?? null;
}
