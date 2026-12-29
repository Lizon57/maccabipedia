import "server-only";
import { pictureUrl } from "@/lib/pictures";
import type { PlayerPhoto } from "./photo";
import photos from "./photos.json";

// The list grows to hundreds of entries (T86): it is read on the server only and the page passes
// one photo down, so it never reaches the browser. The files are in outside storage (`pictures.ts`).
const DEFAULT_POSITION = "50% 0%"; // tall photos keep the top, where the face is
const LIST: Record<string, { file: string; position?: string }> = photos;

/** The photo of a player by our person ID, or null when we hold none. */
export function photoOf(personId: number): PlayerPhoto | null {
  const entry = LIST[String(personId)];
  const src = entry === undefined ? null : pictureUrl(`players/photos/${entry.file}`);
  return src === null ? null : { src, position: entry?.position ?? DEFAULT_POSITION };
}
