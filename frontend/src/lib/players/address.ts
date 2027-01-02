// The players portal's address (T44): the branch, the tab, and the filters of "כל השחקנים". The
// only file that knows the parameter names; what is at its default is left out.
import type { PositionName, Sport } from "../api/types";
import { POSITION_LABEL } from "../labels";
import { SPORTS } from "../params";
import type { FilterFields } from "../portal/filter-panel";
import { firstValue, type QueryParams, readDecade, readOneOf, readShown } from "../query";

export const TABS = ["squad", "leaders", "all"] as const;
export type PlayersTab = (typeof TABS)[number];

export const SORTS = ["games", "name", "newest", "scored", "titles"] as const;
export type PlayersSort = (typeof SORTS)[number];
/** The current squad's order: by position, or by all-time games inside each position. */
export const SQUAD_SORTS = ["position", "games"] as const;
export type SquadSort = (typeof SQUAD_SORTS)[number];

/** `none`: the players with no position. */
export type PositionChoice = PositionName | "none";
/** In the order they are offered. */
export const ORIGINS = ["home", "foreign", "naturalized"] as const;
export type OriginChoice = (typeof ORIGINS)[number];
/** A title he won; `ten`: 10 titles and more; `none`: no title. */
export const TITLE_CHOICES = ["plate", "state_cup", "international", "ten", "none"] as const;
export type TitleChoice = (typeof TITLE_CHOICES)[number];
/** How many official games he played. */
export const GAMES_CHOICES = ["1", "2-49", "50-99", "100"] as const;
export type GamesChoice = (typeof GAMES_CHOICES)[number];
/** What the site has of him. */
export const HAS_CHOICES = ["song", "stickers", "photos", "coach"] as const;
export type HasChoice = (typeof HAS_CHOICES)[number];
/** The titles the most titled are ranked by; `other` takes the super cup too. */
export const CUP_CHOICES = ["plate", "state_cup", "international", "other"] as const;
export type CupChoice = (typeof CUP_CHOICES)[number];
/** Leaders: the sum of all games, or the average of one. */
export const PERS = ["total", "game"] as const;
export type Per = (typeof PERS)[number];

/** How many players the list shows at first, and how many more each press adds. */
export const SHOWN_STEP = 50;

export type PlayersFilters = {
  sport: Sport;
  tab: PlayersTab;
  /** The text typed in the box, trimmed. */
  q: string;
  origin: OriginChoice | null;
  position: PositionChoice | null;
  /** A decade's first year (`1990`), or `now`: the current squad. */
  when: "now" | number | null;
  title: TitleChoice | null;
  games: GamesChoice | null;
  has: HasChoice | null;
  cup: CupChoice | null;
  per: Per;
  sort: PlayersSort;
  /** The `sort` of the current squad's tab. */
  squadSort: SquadSort;
  show: number;
};

/** What a link may ask for: a missing part is at its default. */
export type PlayersAddress = Partial<PlayersFilters>;

const POSITIONS = [...Object.keys(POSITION_LABEL), "none"] as PositionChoice[];

/** The filters of an address's query (Next's `searchParams`). An unknown value opens the default,
 * a repeated one is read as its first; each tab reads only what it has. */
export function parsePlayersAddress(params: QueryParams): PlayersFilters {
  const first = (name: string) => firstValue(params, name);
  const sport = readOneOf(SPORTS, first("sport")) ?? "football";
  const tab = readOneOf(TABS, first("tab")) ?? "squad";
  const filters: PlayersFilters = {
    sport,
    tab,
    q: "",
    origin: readOneOf(ORIGINS, first("origin")),
    position: null,
    when: null,
    title: null,
    games: null,
    has: null,
    cup: null,
    per: "total",
    sort: "games",
    squadSort: "position",
    show: SHOWN_STEP,
  };
  if (tab === "squad") {
    filters.squadSort = readOneOf(SQUAD_SORTS, first("sort")) ?? "position";
    return filters;
  }

  filters.position = readOneOf(POSITIONS, first("position"));
  filters.when = first("when") === "now" ? "now" : readDecade(first("when"));
  if (tab === "leaders") {
    filters.cup = readOneOf(CUP_CHOICES, first("cup"));
    filters.per = readOneOf(PERS, first("per")) ?? "total";
    return filters;
  }

  filters.q = first("q");
  filters.title = readOneOf(TITLE_CHOICES, first("title"));
  filters.games = readOneOf(GAMES_CHOICES, first("games"));
  filters.has = readOneOf(HAS_CHOICES, first("has"));
  filters.sort = readOneOf(SORTS, first("sort")) ?? "games";
  filters.show = readShown(first("show"), SHOWN_STEP);
  return filters;
}

/** Every parameter of an address, "" for one at its default or not of its tab, in its order. */
export function playersFields(address: PlayersAddress): FilterFields {
  const { sport, tab = "squad", q, origin, position, when, title, games, has } = address;
  const { cup, per, sort, squadSort, show } = address;
  const all = tab === "all";
  const leaders = tab === "leaders";
  const listed = all || leaders;
  const order =
    tab === "squad"
      ? squadSort === "games" && squadSort
      : all && sort !== "games" && sort !== undefined && sort;
  return {
    sport: sport === undefined || sport === "football" ? "" : sport,
    tab: tab === "squad" ? "" : tab,
    q: (all && q?.trim()) || "",
    origin: origin ?? "",
    position: (listed && position) || "",
    when: listed && when ? String(when) : "",
    title: (all && title) || "",
    games: (all && games) || "",
    has: (all && has) || "",
    cup: (leaders && cup) || "",
    per: leaders && per === "game" ? per : "",
    sort: order || "",
    show: all && show !== undefined && show > SHOWN_STEP ? String(show) : "",
  };
}

/** True when the reader chose a filter. */
export function isListFiltered(filters: PlayersFilters): boolean {
  const { q, origin, position, when, title, games, has } = filters;
  return q !== "" || [origin, position, when, title, games, has].some((each) => each !== null);
}

/** The query of an address (no `?`): the parts that are not at their default, in a fixed order. */
export function playersQuery(address: PlayersAddress): string {
  const fields = Object.entries(playersFields(address)).filter(([, value]) => value !== "");
  return new URLSearchParams(fields).toString();
}

/** True when the address asks for more than a tab: its page opens at the results. */
export function opensAtResults(address: PlayersAddress): boolean {
  return [...new URLSearchParams(playersQuery(address)).keys()].some(
    (name) => name !== "sport" && name !== "tab",
  );
}
