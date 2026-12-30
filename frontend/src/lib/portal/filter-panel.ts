// What a portal's filter panel is given (T58): data only, so any list of cards can have one. The whole
// choice is the page's query, held as one record of strings: `q` is the text of the search box, `sort`
// the order, `show` how many are shown; the rest are the page's own.

/** Every parameter of the page, "" for one at its default, in the order of the address. */
export type FilterFields = Readonly<Record<string, string>> & { readonly q: string };

/** One choice of a filter: a link that chooses it, or lets go of it when it is the chosen one. */
export type FilterOption = {
  value: string;
  label: string;
  /** How many the list would have. */
  count: string;
  href: string;
  current: boolean;
  /** It would leave nothing: drawn, not pressed. */
  empty: boolean;
};

export type FilterGroup =
  /** A few choices, all in view. `label` null: they name themselves. */
  | { key: string; label: string | null; look: "options"; options: FilterOption[] }
  /** Many: one list, whose first entry lets go of the filter. */
  | {
      key: string;
      label: string | null;
      look: "list";
      options: { value: string; label: string }[];
    };

export type FilterPanelModel = {
  path: string;
  fields: FilterFields;
  searchLabel: string;
  groups: FilterGroup[];
  /** How many filters are on, the search apart. */
  on: number;
  /** The address with nothing chosen; null when nothing is. */
  clearHref: string | null;
  /** "הצגת 12 יריבות": closes the panel on a phone. */
  done: string;
};

/** The address of a choice. With more than the branch chosen it ends in `#results`, so a shared or a
 * script-free page opens at the list, not at the banner. */
export function filterAddress(path: string, fields: FilterFields): string {
  const query = new URLSearchParams(Object.entries(fields).filter(([, value]) => value !== ""));
  const text = query.toString();
  const chosen = [...query.keys()].some((name) => name !== "sport");
  return `${path}${text === "" ? "" : `?${text}`}${chosen ? "#results" : ""}`;
}
