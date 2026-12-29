// A season's squad photo (T141): the list the sync writes, and which part of a photo a banner keeps
// in view. Every use of `squad-photos.json` on the site goes through here.
import type { Sport } from "../api/types";
import { bannerPicture, squadPicture } from "../pictures";
import squadPhotos from "./squad-photos.json";

const SQUADS: Record<string, { file: string; sha1: string }> = squadPhotos;

const keyOf = (sport: Sport, slug: string) => `${sport}-${slug}`;

/** What a banner keeps in view, on a phone and from 48rem, where the photo's right part is under the
 * shade: there its left edge is the one that must cut no head. Set by eye, a photo at a time. */
const FOCUS: Record<string, readonly [phone: string, wide: string]> = {
  "football-2024-25": ["50% 45%", "15% 12%"],
  "football-1976-77": ["50% 0", "30% 0"],
  "basketball-1976-77": ["40% 8%", "15% 8%"],
  "basketball-2003-04": ["38% 15%", "5% 15%"],
  "volleyball-2025-26": ["50% 0", "40% 0"],
};
const FOCUS_OF_NEW = ["50% 30%", "30% 20%"] as const;

export const hasSquadPhoto = (sport: Sport, slug: string): boolean => keyOf(sport, slug) in SQUADS;

/** The photo as a banner's slide draws it; null when there is none or no address of pictures. */
export function squadBand(sport: Sport, slug: string) {
  const key = keyOf(sport, slug);
  const squad = SQUADS[key];
  if (squad === undefined) return null;
  const files = bannerPicture(`seasons/squads/${squad.file}`, undefined, squad.sha1);
  const [focus, focusWide] = FOCUS[key] ?? FOCUS_OF_NEW;
  return files === null ? null : { ...files, focus, focusWide };
}

/** The branch's newest squad photo, as a banner's slide draws it; null as above. */
export function latestSquadBand(sport: Sport) {
  const slugs = Object.keys(SQUADS).filter((key) => key.startsWith(`${sport}-`));
  const newest = slugs.sort().at(-1);
  return newest === undefined ? null : squadBand(sport, newest.slice(sport.length + 1));
}

/** The photo at a card's size; null as above. */
export function squadCard(sport: Sport, slug: string): string | null {
  const squad = SQUADS[keyOf(sport, slug)];
  return squad === undefined ? null : squadPicture(squad.file, squad.sha1);
}
