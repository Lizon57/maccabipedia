// What each kind of page has, by the owner's file `page-features.json` (T159): is the feature on, and
// its numbers. Read at build time. A kind is in the file once its pages can show the feature: a
// contents list needs the page's parts, which songs, players and games do not give yet.
import file from "./page-features.json";
import type { PageKind } from "./routes";

/** The kinds of page that can have a table of contents. */
export const TOC_KINDS = [
  "season",
  "opponent",
  "venue",
  "competition",
  "cabinet",
  "songs",
] as const satisfies readonly PageKind[];
export type TocKind = (typeof TOC_KINDS)[number];

/** A phone is under 48rem, as in the rest of the site; a tablet is a computer. */
export type Device = "phone" | "computer";

/** `from`: the least titles a page needs to show the list, on each device. A title is a section with a
 * bar of its own, so a squad's positions, the games' tabs and a cabinet's shelves do not count, nor
 * do the notes. */
export type TocRule = { on: boolean; from: Readonly<Record<Device, number>> };

/** Where the list shows. The server does not know the width, so it is sent when any device shows it
 * and the CSS hides it on the other (T160). */
export type TocOn = Readonly<Record<Device, boolean>>;

const FEATURES: Readonly<Record<TocKind, { toc: TocRule }>> = file;

/** The devices on which a page with this many titles shows its contents list. */
export function tocOn(kind: TocKind, titles: number, rule: TocRule = FEATURES[kind].toc): TocOn {
  const on = (device: Device) => rule.on && titles >= rule.from[device];
  return { phone: on("phone"), computer: on("computer") };
}

/** Whether pages of the kind have a contents list at all. */
export function hasToc(kind: PageKind): boolean {
  const known = TOC_KINDS.find((one) => one === kind);
  return known !== undefined && FEATURES[known].toc.on;
}
