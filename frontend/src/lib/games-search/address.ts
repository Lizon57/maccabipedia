// The address of the game search (T13): the branch, the ten filters, official, the order and how many
// cards. What is at its default is left out. Every page can lead to it, so this file is in every
// page's scripts: names only, no words (T149); reading one is in `filters.ts`.
import type { Sport } from "../api/types";

/** The filters that a change of branch keeps: the same choices in every branch. */
export const SHORT_FILTERS = ["kind", "stage", "place", "result", "decade", "margin"] as const;
/** The filters that name a thing of one branch. */
export const NAMED_FILTERS = ["opponent", "competition", "season", "venue", "coach"] as const;
export const GAME_FILTERS = [...NAMED_FILTERS, ...SHORT_FILTERS] as const;

export type ShortFilter = (typeof SHORT_FILTERS)[number];
export type NamedFilter = (typeof NAMED_FILTERS)[number];
export type GameFilter = (typeof GAME_FILTERS)[number];

/** How many cards at first and how many more each press adds; at most this many. */
export const GAMES_STEP = 30;
export const GAMES_MOST = 300;

/** A filter's "" is not chosen. */
export type GamesFilters = Record<GameFilter, string> & {
  sport: Sport;
  /** "all": friendlies too. */
  official: "" | "all";
  /** "": newest first. */
  sort: "" | "old" | "win" | "loss";
  show: number;
  /** The search has no text: `useAddressFilters` asks for the field. */
  q: "";
};

/** What a link may ask for: a missing part is at its default. */
export type GamesAddress = Partial<GamesFilters>;

export function gamesSearchPath(address: GamesAddress = {}): string {
  const { sport = "football", official = "", sort = "", show = GAMES_STEP } = address;
  const params = new URLSearchParams();
  if (sport !== "football") params.set("sport", sport);
  for (const name of GAME_FILTERS) {
    const value = address[name];
    if (value) params.set(name, value);
  }
  if (official) params.set("official", official);
  if (sort) params.set("sort", sort);
  if (show > GAMES_STEP) params.set("show", String(show));
  const query = params.toString();
  return query === "" ? "/games" : `/games?${query}`;
}
