// The players portal's address (T44): the branch, the tab, and the filters of "כל השחקנים". The
// only file that knows the parameter names; what is at its default is left out.
import type { PositionName, Sport } from "../api/types";
import { POSITION_LABEL } from "../labels";
import { SPORTS } from "../params";

export const TABS = ["squad", "leaders", "all"] as const;
export type PlayersTab = (typeof TABS)[number];

export const SORTS = ["games", "name", "newest", "scored"] as const;
export type PlayersSort = (typeof SORTS)[number];

/** `none`: the players with no position. */
export type PositionChoice = PositionName | "none";

/** How many players the list shows at first, and how many more each press adds. */
export const SHOWN_STEP = 50;

export type PlayersFilters = {
  sport: Sport;
  tab: PlayersTab;
  /** The text typed in the box, trimmed. */
  q: string;
  position: PositionChoice | null;
  /** `1990`. */
  decade: number | null;
  sort: PlayersSort;
  show: number;
  /** A repeated or unknown filter in the address: the empty result, never a 404. */
  invalid: boolean;
  /** The lists whose value in the address is unknown: each shows it, so another can be chosen. */
  bad?: ("position" | "decade" | "sort")[];
};

/** What a link may ask for: a missing part is at its default. */
export type PlayersAddress = {
  sport?: Sport;
  tab?: PlayersTab;
  q?: string;
  position?: PositionChoice | null;
  decade?: number | null;
  sort?: PlayersSort;
  show?: number;
};

type Params = Readonly<Record<string, string | string[] | undefined>>;

const POSITIONS = [...Object.keys(POSITION_LABEL), "none"] as PositionChoice[];

/** The filters of an address's query (Next's `searchParams`). An unknown `sport` or `tab` opens
 * the default; the filters are read on the list's tab only. */
export function parsePlayersAddress(params: Params): PlayersFilters {
  const first = (name: string): string => {
    const value = params[name];
    return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
  };
  const sport = SPORTS.find((known) => known === first("sport")) ?? "football";
  const tab = TABS.find((known) => known === first("tab")) ?? "squad";
  const filters: PlayersFilters = {
    sport,
    tab,
    q: "",
    position: null,
    decade: null,
    sort: "games",
    show: SHOWN_STEP,
    invalid: false,
  };
  if (tab !== "all") return filters;

  const one = (name: string): string => {
    const value = params[name];
    // a repeated value is no one's choice
    if (Array.isArray(value) && value.length > 1) filters.invalid = true;
    return first(name);
  };
  const unknown = (name: "position" | "decade" | "sort") => {
    filters.invalid = true;
    filters.bad = [...(filters.bad ?? []), name];
  };
  filters.q = one("q");
  const position = one("position");
  if (position !== "") {
    const found = POSITIONS.find((known) => known === position);
    if (found === undefined) unknown("position");
    else filters.position = found;
  }
  const decade = one("decade");
  if (decade !== "") {
    if (/^(19|20)\d0$/.test(decade)) filters.decade = Number(decade);
    else unknown("decade");
  }
  const sort = one("sort");
  if (sort !== "") {
    const found = SORTS.find((known) => known === sort);
    if (found === undefined) unknown("sort");
    else filters.sort = found;
  }
  const show = one("show");
  if (/^\d{1,4}$/.test(show)) filters.show = Math.max(SHOWN_STEP, Number(show));
  return filters;
}

/** True when the reader chose a filter (a bad value counts: it gives the empty result). */
export function isListFiltered(filters: PlayersFilters): boolean {
  return (
    filters.q !== "" || filters.position !== null || filters.decade !== null || filters.invalid
  );
}

/** The query of an address (no `?`): the parts that are not at their default, in a fixed order. */
export function playersQuery(address: PlayersAddress): string {
  const query = new URLSearchParams();
  if (address.sport && address.sport !== "football") query.set("sport", address.sport);
  const tab = address.tab ?? "squad";
  if (tab !== "squad") query.set("tab", tab);
  if (tab === "all") {
    const q = address.q?.trim();
    if (q) query.set("q", q);
    if (address.position) query.set("position", address.position);
    if (address.decade) query.set("decade", String(address.decade));
    if (address.sort && address.sort !== "games") query.set("sort", address.sort);
    if (address.show !== undefined && address.show > SHOWN_STEP) {
      query.set("show", String(address.show));
    }
  }
  return query.toString();
}

/** True when the address asks for more than a tab: its page opens at the results. */
export function opensAtResults(address: PlayersAddress): boolean {
  return [...new URLSearchParams(playersQuery(address)).keys()].some(
    (name) => name !== "sport" && name !== "tab",
  );
}
