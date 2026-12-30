// What each kind of page has, by the owner's file `page-features.json` (T159): is the feature on, and
// its numbers. Read at build time. A kind is in the file once its pages can show the feature: a
// contents list needs the page's parts, which songs, players and games do not give yet.
import file from "./page-features.json";
import type { TocPart } from "./page-toc";
import type { PageKind } from "./routes";

/** The kinds of page that can have a table of contents. */
export const TOC_KINDS = [
  "season",
  "opponent",
  "cabinet",
  "songs",
] as const satisfies readonly PageKind[];
export type TocKind = (typeof TOC_KINDS)[number];

/** `from`: the least titles a page needs to show the list. A title is a section with a bar of its own,
 * so a squad's positions, the games' tabs and a cabinet's shelves do not count, nor do the notes. */
export type TocRule = { on: boolean; from: number };

const FEATURES: Readonly<Record<TocKind, { toc: TocRule }>> = file;

/** The parts of a page's contents list; none when its kind has no list, or the page too few titles. */
export function tocParts(
  kind: TocKind,
  parts: TocPart[],
  rule: TocRule = FEATURES[kind].toc,
): TocPart[] {
  return rule.on && parts.length >= rule.from ? parts : [];
}

/** Whether pages of the kind have a contents list at all. */
export function hasToc(kind: PageKind): boolean {
  const known = TOC_KINDS.find((one) => one === kind);
  return known !== undefined && FEATURES[known].toc.on;
}
