// What a portal with a filter box, results and shelves shares (T183): the songs' and the tickets'.
// Pure. Each portal keeps its filters, rules and words; `components/ui/browse` draws these.

/** How many tiles the results show at first, and how many more each "עוד" adds. */
export const FIRST_SHOWN = 20;
export const MORE_SHOWN = 40;

/** The parameter that only asks for more results of the same list: a press of "עוד" keeps the
 * tiles on screen instead of showing the list loader (T61). */
export const SHOW_PARAM = "show";

/** What the box needs of a portal's filters; each list and chip group names one more of them. */
export type BrowseFilters = { q: string; show: number };

export type Option = { value: string; label: string };

/** A list of the box. */
export type ListData = {
  /** The filter it sets, and its name in the address. */
  name: string;
  label: string;
  /** The row that chooses nothing. */
  all: string;
  options: readonly Option[];
};

/** A row of chips that set one filter; a press on the chosen one clears it. */
export type ChipGroup = {
  name: string;
  legend: string;
  chips: readonly (Option & { count: number })[];
};

/** "עוד" under the results: how many are left, its address and the tile the focus goes to. */
export type More = { left: number; href: string; focusId: string };

export type ResultsModel<T> = {
  /** How many the filters pick, in words. */
  found: string;
  /** The tiles on screen; none for the empty answer. */
  tiles: T[];
  /** Null when all are shown. */
  more: More | null;
};

/** "עוד" after the first `show` of `matches`: `hrefOf` is the same filters with more shown. */
export function moreOf<T>(
  matches: readonly T[],
  show: number,
  hrefOf: (show: number) => string,
  idOf: (match: T) => string,
): More | null {
  const next = matches[show];
  if (show <= 0 || next === undefined) return null;
  const more = show === FIRST_SHOWN ? FIRST_SHOWN + MORE_SHOWN : show + MORE_SHOWN;
  return { left: matches.length - show, href: hrefOf(more), focusId: idOf(next) };
}
