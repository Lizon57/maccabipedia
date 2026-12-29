// The song pictures we hold (T50): the small still of each song's first YouTube video, in
// `songs/stills/<youtube id>.jpg` of `pictures.ts`, fetched by `scripts/song-stills.mjs`, which also writes
// `stills.json`, the IDs we hold. A song whose ID is not listed has no picture and its card shows
// the clef: a song added by a later export is never a broken picture. Many videos show the very same
// picture; `same-stills.json` (kept by hand) points each of them at the one file we keep.
// It also has the owner's choices (2026-12-25): seven crowd photos per organisation stand in for all
// its other ones, and `null` is a picture too weak to show, so the song gets the clef.
import { pictureUrl } from "../pictures";
import same from "./same-stills.json";
import held from "./stills.json";

const HELD: ReadonlySet<string> = new Set(held);
const SAME: ReadonlyMap<string, string | null> = new Map(Object.entries(same));

/** The address of the song's still, or null when we hold none (no video, another site, removed). */
export function stillOf(youtubeId: string | null): string | null {
  if (youtubeId === null) return null;
  const kept = SAME.get(youtubeId);
  const id = kept === undefined ? youtubeId : kept;
  return id !== null && HELD.has(id) ? pictureUrl(`songs/stills/${id}.jpg`) : null;
}
