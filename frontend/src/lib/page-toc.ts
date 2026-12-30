// The table of contents' types and rules (T38). Knows nothing about seasons: a page builds its
// `TocPart[]` and the shared block (`components/ui/page-toc/`) shows it.

export type TocCount = {
  /** The number the bar shows beside the name (the text, with its noun, is what is read). */
  value: number;
  /** With its noun: "14 שחקנים", "36 משחקים". */
  text: string;
};

export type TocEntry = {
  /** The id of the heading or panel, and so the `#` address. */
  id: string;
  label: string;
  count: TocCount | null;
  /** The heading to scroll to when it is not `id` (a games tab: `id: "games-cup"`, `landing:
   * "games-heading"`). Entries sharing a landing are told apart by their panel being open. */
  landing?: string;
};

/** Where the reader is: the marked place and its part (ids). */
export type TocCurrent = { part: string | null; entry: string | null };

export type TocPart = {
  /** The id of the part's heading. */
  id: string;
  label: string;
  /** The part's name in the bar ("סגל"). */
  short: string;
  /** Empty: the part stands alone and is itself the one place (games with a single kind). */
  entries: TocEntry[];
};

/** A part that stands alone: one place, at its own heading. */
export const onePlace = (id: string, label: string, short = label): TocPart => ({
  id,
  label,
  short,
  entries: [],
});

/** Every place to jump to, in page order: a part's entries, or the part itself when it has none.
 * A closed part (T39, `closed` holds part ids) is one place, itself: its entries are not on the
 * page, the reader sees only its bar. */
export function placesOf(
  parts: readonly TocPart[],
  closed: ReadonlySet<string> = new Set(),
): TocEntry[] {
  return parts.flatMap((part) =>
    part.entries.length > 0 && !closed.has(part.id)
      ? part.entries
      : [{ id: part.id, label: part.label, count: null }],
  );
}

/** One place to jump to, as the page measures it. */
export type Place = {
  /** The entry's id. */
  id: string;
  /** The heading's distance from the window's top, or null when it is not on the page now (a games
   * tab that is not open). */
  top: number | null;
};

/** The part of the window, from the top, a heading has to pass to count as "in view". */
export function markLine(viewportHeight: number): number {
  return Math.max(120, viewportHeight * 0.25);
}

/** The entry to mark: the last place whose heading passed the upper part of the window; at the
 * page's top (none passed) the first; at the page's end the last. Always one, unless no place is
 * on the page. `places` are in page order. */
export function markedEntry(
  places: readonly Place[],
  viewportHeight: number,
  atEnd: boolean,
): string | null {
  const shown = places.filter((place) => place.top !== null);
  const first = shown[0];
  if (first === undefined) return null;
  if (atEnd) return shown[shown.length - 1]?.id ?? first.id;
  const line = markLine(viewportHeight);
  let marked = first;
  for (const place of shown) {
    // Two sections side by side: the first of them is marked.
    if (place.top !== null && place.top <= line && place.top !== marked.top) marked = place;
  }
  return marked.id;
}

/** Whether the reader is at the page's end. It needs a scroll: with both sections closed a tall
 * window does not scroll at all, and there the first place is marked, not the last (T39). */
export function atPageEnd(viewportHeight: number, scrollY: number, scrollHeight: number): boolean {
  return scrollY > 0 && viewportHeight + scrollY >= scrollHeight - 2;
}

/** How long the page must have rested before the next scroll counts as the reader's own. */
export const HOLD_REST_MS = 150;

/** After a jump the entry stays marked, whatever the heading's position, until the reader scrolls:
 * a wheel or touch move at once, any other scroll event only after the jump's own scrolling has
 * rested for `HOLD_REST_MS`. */
export function holdReleased(restMs: number, userInput: boolean): boolean {
  return userInput || restMs >= HOLD_REST_MS;
}

/** The part a place belongs to: its entry, or the part itself (a part that stands alone, or a
 * closed one, is its own place). */
export function partOf(parts: readonly TocPart[], entryId: string | null): TocPart | null {
  if (entryId === null) return null;
  return (
    parts.find((part) => part.id === entryId || part.entries.some((e) => e.id === entryId)) ?? null
  );
}

/** The heading a jump scrolls to. */
export function landingOf(entry: TocEntry): string {
  return entry.landing ?? entry.id;
}
