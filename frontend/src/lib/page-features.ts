// What each kind of page has, by the owner's file `page-features.json` (T159, T191): page, then
// feature, then its value, or "off". `page-features.schema.json` lists what may be written, and the
// editor reads it. Read at build time. A kind is in the file once its pages can show the feature: a
// contents list needs the page's parts, which songs, players and games do not give yet.
import file from "./page-features.json";
import type { PageKind } from "./routes";
import type { TileLook } from "./tile";

/** The kinds of page that can have a table of contents. */
export const TOC_KINDS = [
  "season",
  "opponent",
  "venue",
  "competition",
  "cabinet",
  "songs",
  "tickets",
  "posters",
] as const satisfies readonly PageKind[];
export type TocKind = (typeof TOC_KINDS)[number];

/** The portals whose tiles take a look from the file: a portal of many, not the page of one. */
export const TILE_KINDS = ["opponents", "venues", "competitions", "songs"] as const;
export type TileKind = (typeof TILE_KINDS)[number];

/** The portal's look. A JSON import types the word as `string`, so any word but "poster" is the
 * scoreboard; the schema and the test refuse another. Songs have no numbers: theirs is the poster
 * whatever the file says, and only the file's test reads their line. */
export function tileLook(
  kind: Exclude<TileKind, "songs">,
  word: string = FEATURES[kind].tile,
): TileLook {
  return word === "poster" ? "poster" : "scoreboard";
}

/** A phone is under 48rem, as in the rest of the site; a tablet is a computer. */
export type Device = "phone" | "computer";

/** The least titles a page needs to show the list, on each device, or "off" (a JSON import types any
 * word as `string`; the test allows only this one). A title is a section with a bar of its own, so a
 * squad's positions, the games' tabs and a cabinet's shelves do not count, nor do the notes. */
export type TocRule = string | Readonly<Record<Device, number>>;

/** Where the list shows. The server does not know the width, so it is sent when any device shows it
 * and the CSS hides it on the other (T160). */
export type TocOn = Readonly<Record<Device, boolean>>;

const FEATURES: Readonly<
  Record<TocKind, { contents: TocRule }> & Record<TileKind, { tile: string }>
> = file;

/** The devices on which a page with this many titles shows its contents list. */
export function tocOn(
  kind: TocKind,
  titles: number,
  rule: TocRule = FEATURES[kind].contents,
): TocOn {
  const on = (device: Device) => typeof rule !== "string" && titles >= rule[device];
  return { phone: on("phone"), computer: on("computer") };
}

/** Whether pages of the kind have a contents list at all. */
export function hasToc(kind: PageKind): boolean {
  const known = TOC_KINDS.find((one) => one === kind);
  return known !== undefined && typeof FEATURES[known].contents !== "string";
}
