// Reading the address of the game search, changing it and asking the API by it. Pure: the server's
// page and the box in the browser both use it. A value the API would refuse for its form is as if it
// was not there.
import type { Sport } from "../api/types";
import { parseSeasonSlug, parseSport } from "../params";
import {
  GAME_FILTERS,
  GAMES_MOST,
  GAMES_STEP,
  type GameFilter,
  type GamesFilters,
  NAMED_FILTERS,
  type NamedFilter,
} from "./address";

type Params = Record<string, string | string[] | undefined>;

/** The closed lists of values, in the order of the choices. */
export const VALUES = {
  kind: ["league", "cup", "international", "other"],
  stage: ["final", "semi", "quarter", "last16"],
  place: ["home", "away", "neutral", "radius"],
  result: ["win", "draw", "loss"],
  margin: ["close", "big", "huge"],
} as const;

export const SORTS = ["", "old", "win", "loss"] as const;

/** Volleyball's widest margin is 3:0: it has no `huge`. */
export const marginsOf = (sport: Sport): readonly (typeof VALUES.margin)[number][] =>
  sport === "volleyball" ? ["close", "big"] : VALUES.margin;

const ID = /^[1-9]\d{0,9}$/;
const isDecade = (value: string) => /^(19|20)\d0$/.test(value);
const oneOf = (list: readonly string[]) => (value: string) => list.includes(value);

function checks(sport: Sport): Record<GameFilter, (value: string) => boolean> {
  return {
    opponent: (value) => ID.test(value),
    competition: (value) => ID.test(value),
    venue: (value) => ID.test(value),
    coach: (value) => ID.test(value),
    season: (value) => parseSeasonSlug(value) !== null,
    decade: isDecade,
    kind: oneOf(VALUES.kind),
    stage: oneOf(VALUES.stage),
    place: oneOf(VALUES.place),
    result: oneOf(VALUES.result),
    margin: oneOf(marginsOf(sport)),
  };
}

/** Two filters that ask the same thing: choosing one lets go of the other. */
export const SIBLING: Partial<Record<GameFilter, GameFilter>> = {
  kind: "competition",
  competition: "kind",
  season: "decade",
  decade: "season",
};

export function emptyFilters(sport: Sport = "football"): GamesFilters {
  const none = Object.fromEntries(GAME_FILTERS.map((name) => [name, ""])) as Record<
    GameFilter,
    string
  >;
  return { ...none, sport, official: "", sort: "", show: GAMES_STEP, q: "" };
}

export function parseGamesAddress(params: Params): GamesFilters {
  // A value given twice is no value.
  const one = (name: string) => {
    const value = params[name];
    return typeof value === "string" ? value : "";
  };
  const sport = parseSport(one("sport")) ?? "football";
  const filters = emptyFilters(sport);
  const check = checks(sport);
  for (const name of GAME_FILTERS) {
    const value = one(name);
    if (value !== "" && check[name](value)) filters[name] = value;
  }
  // Both of a pair cannot be said: the narrower one holds.
  if (filters.competition !== "") filters.kind = "";
  if (filters.season !== "") filters.decade = "";
  if (one("official") === "all") filters.official = "all";
  filters.sort = SORTS.find((sort) => sort === one("sort")) ?? "";
  const show = Number(one("show"));
  if (Number.isInteger(show / GAMES_STEP) && show > GAMES_STEP && show <= GAMES_MOST) {
    filters.show = show;
  }
  return filters;
}

/** The filters after a change: the cards are shown from the start, a sibling lets go, and another
 * branch drops what names a thing of the old one. */
export function changedGames(last: GamesFilters, change: Partial<GamesFilters>): GamesFilters {
  const next: GamesFilters = { ...last, show: GAMES_STEP, ...change };
  for (const name of GAME_FILTERS) {
    const other = SIBLING[name];
    if (other !== undefined && change[name]) next[other] = "";
  }
  if (next.sport !== last.sport) {
    for (const name of NAMED_FILTERS) next[name] = change[name] ?? "";
    const check = checks(next.sport);
    for (const name of GAME_FILTERS) {
      if (next[name] !== "" && !check[name](next[name])) next[name] = "";
    }
  }
  return next;
}

export const chosenFilters = (filters: GamesFilters): readonly GameFilter[] =>
  GAME_FILTERS.filter((name) => filters[name] !== "");

export const withoutNamed = (filters: GamesFilters): GamesFilters => ({
  ...filters,
  ...(Object.fromEntries(NAMED_FILTERS.map((name) => [name, ""])) as Record<NamedFilter, string>),
});

/** The API's query of these filters. It always has `limit`, so the answer is never kept. */
export function apiQuery(filters: GamesFilters): string {
  const params = new URLSearchParams();
  for (const name of GAME_FILTERS) if (filters[name] !== "") params.set(name, filters[name]);
  if (filters.official) params.set("official", filters.official);
  if (filters.sort) params.set("sort", filters.sort);
  params.set("limit", String(filters.show));
  return params.toString();
}

/** Where the whole list of a long filter is asked for, under the other filters: its own value and
 * its sibling's are put aside, and the order and the number of cards change nothing. */
export function choicesAddress(filters: GamesFilters, name: NamedFilter): string {
  const asked = { ...filters, [name]: "", sort: "" as const, show: GAMES_STEP };
  const other = SIBLING[name];
  if (other !== undefined) asked[other] = "";
  return `/api/sports/${filters.sport}/games/choices/${name}?${apiQuery(asked)}`;
}
