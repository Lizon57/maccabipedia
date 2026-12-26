import "server-only";
import { playerPhotoUrl } from "@/lib/pictures";
import type { PlayerPhoto } from "./photo";
import photos from "./photos.json";

// The list grows to hundreds of entries (T86): it is read on the server only and the page passes
// one photo down, so it never reaches the browser. T53 (picture storage) replaces it.
const DEFAULT_POSITION = "50% 0%"; // tall photos keep the top, where the face is
const LIST: Record<string, { file: string; position?: string }> = photos;

/** The photo of a player by our person ID, or null when we hold none. */
export function photoOf(personId: number): PlayerPhoto | null {
  const entry = LIST[String(personId)];
  if (entry === undefined) return null;
  return { src: playerPhotoUrl(entry.file), position: entry.position ?? DEFAULT_POSITION };
}
