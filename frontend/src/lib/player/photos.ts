import "server-only";
import { profilePicture } from "@/lib/pictures";
import type { PlayerPhoto } from "./photo";
import photos from "./photos.json";

// The list grows to hundreds of entries (T86): it is read on the server only and the page passes
// one photo down, so it never reaches the browser. The files are in outside storage (`pictures.ts`).
// `pnpm sync-wiki send` writes it (T141); only `position` is written by hand, rarely.
const DEFAULT_POSITION = "50% 0%"; // tall photos keep the top, where the face is
type Entry = { file: string; sha1: string; wide: boolean; position?: string };
const LIST: Record<string, Entry> = photos;

/** The photo of a player by our person ID, or null when we hold none. */
export function photoOf(personId: number): PlayerPhoto | null {
  const entry = LIST[String(personId)];
  if (entry === undefined) return null;
  const src = profilePicture(entry.file, entry.sha1, entry.wide);
  return src === null ? null : { src, position: entry.position ?? DEFAULT_POSITION };
}
