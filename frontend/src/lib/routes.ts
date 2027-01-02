// The one URL table (D74): every page type, built or reserved. Pages use `links`, which gives
// null for a page not built yet (callers render muted "(בקרוב)" text, never a dead link).
// `paths` always gives the path (tests, later redirects). When a page lands, flip its BUILT flag.

import type { Sport } from "./api/types";
import type { CompetitionsAddress } from "./competitions/address";
import { type GamesAddress, gamesSearchPath } from "./games-search/address";
import { UNKNOWN } from "./labels";
import { opensAtResults, type PlayersAddress, playersQuery } from "./players/address";
import { type PortalAddress, portalAddress } from "./portal/address";
import { type SeasonsAddress, seasonsQuery } from "./seasons/address";
import { type SongsAddress, songsQuery } from "./songs/filters";
import {
  type TicketsAddress,
  opensAtResults as ticketResults,
  ticketsQuery,
} from "./tickets/filters";

export type PageKind =
  | "home"
  | "game"
  | "season"
  | "gamesSearch"
  | "opponent"
  | "opponents"
  | "venue"
  | "venues"
  | "sportsSeasons"
  | "sport"
  | "competition"
  | "competitions"
  | "coach"
  | "player"
  | "players"
  | "song"
  | "songs"
  | "tickets"
  | "posters"
  | "library"
  | "libraryItem"
  | "titles"
  | "cabinet";

export const BUILT: Readonly<Record<PageKind, boolean>> = {
  home: true,
  game: true, // T08
  season: true, // T07
  gamesSearch: true, // T13
  opponent: true, // T19
  opponents: true, // T58
  venue: true, // T148
  venues: true, // T146
  sportsSeasons: true, // T09
  sport: false, // reserved, no page planned
  competition: true, // T134
  competitions: true, // T134
  coach: true, // T135
  player: true, // T29
  players: true, // T44
  song: true, // T49
  songs: true, // T50
  tickets: true, // T183
  posters: true, // T193
  library: true, // T194
  libraryItem: true, // T194
  titles: true, // T75
  cabinet: true, // T75
};

const seg = encodeURIComponent;

/** The address of the tickets' or the posters' portal. */
function itemsPath(path: string, address: TicketsAddress): string {
  const query = ticketsQuery(address);
  const page = query === "" ? path : `${path}?${query}`;
  return ticketResults(address) ? `${page}#results` : page;
}

export const paths = {
  home: (): string => "/",
  game: (sport: Sport, id: number): string => `/${seg(sport)}/games/${seg(String(id))}`,
  season: (sport: Sport, slug: string): string => `/${seg(sport)}/seasons/${seg(slug)}`,
  /** The game search (T13): one page, the branch in the query. */
  gamesSearch: (address: GamesAddress = {}): string => gamesSearchPath(address),
  opponent: (sport: Sport, id: number): string => `/${seg(sport)}/opponents/${seg(String(id))}`,
  /** The opponents portal (T58); with a filter chosen its address ends in `#results`. */
  opponents: (address: PortalAddress = {}): string => portalAddress("/opponents", address),
  /** A venue's page (T148): the place's group ID. */
  venue: (sport: Sport, id: number): string => `/${seg(sport)}/venues/${seg(String(id))}`,
  /** The venues portal (T146), the same. */
  venues: (address: PortalAddress = {}): string => portalAddress("/venues", address),
  /** The seasons portal (T09). */
  sportsSeasons: (address: SeasonsAddress = {}): string => {
    const query = seasonsQuery(address);
    return query === "" ? "/seasons" : `/seasons?${query}`;
  },
  sport: (sport: Sport): string => `/${seg(sport)}`,
  /** A competition's page (T134): the group ID. */
  competition: (sport: Sport, id: number): string =>
    `/${seg(sport)}/competitions/${seg(String(id))}`,
  /** The competitions list (T134): one branch a view; its kind and order (T200). */
  competitions: (address: CompetitionsAddress = {}): string =>
    portalAddress("/competitions", address),
  player: (id: number): string => `/players/${seg(String(id))}`,
  /** A head coach's page (T135): the person ID, his player number when he has both. */
  coach: (id: number): string => `/coaches/${seg(String(id))}`,
  /** The players portal (T44); with a filter chosen its address ends in `#results`, as the songs'. */
  players: (address: PlayersAddress = {}): string => {
    const query = playersQuery(address);
    const page = query === "" ? "/players" : `/players?${query}`;
    return opensAtResults(address) ? `${page}#results` : page;
  },
  song: (id: number): string => `/songs/${seg(String(id))}`,
  /** The library (T194): one branch a view. */
  library: (address: Pick<PortalAddress, "sport"> = {}): string =>
    portalAddress("/library", address),
  /** A book's or a film's page (T194). */
  libraryItem: (id: number): string => `/library/${seg(String(id))}`,
  /** The titles portal (T75). */
  titles: (): string => "/titles",
  /** A branch's trophy cabinet (T75). */
  cabinet: (sport: Sport): string => `/${seg(sport)}/titles`,
  /** The songs portal; with something chosen, its address ends in `#results` so the page opens with
   * the results in view, not the top of the banner. */
  songs: (address: SongsAddress = {}): string => {
    const query = songsQuery(address);
    return query === "" ? "/songs" : `/songs?${query}#results`;
  },
  /** The tickets portal (T183): with a filter chosen its address ends in `#results`; a branch
   * alone is its shelves. */
  tickets: (address: TicketsAddress = {}): string => itemsPath("/tickets", address),
  /** The posters portal (T193): the same. */
  posters: (address: TicketsAddress = {}): string => itemsPath("/posters", address),
} as const satisfies Record<PageKind, (...args: never[]) => string>;

function gated<A extends unknown[]>(kind: PageKind, path: (...args: A) => string) {
  return (...args: A): string | null => (BUILT[kind] ? path(...args) : null);
}

/** Same arguments as `paths`; null while the page is not built. */
export const links = {
  home: gated("home", paths.home),
  game: gated("game", paths.game),
  season: gated("season", paths.season),
  gamesSearch: gated("gamesSearch", paths.gamesSearch),
  opponent: gated("opponent", paths.opponent),
  opponents: gated("opponents", paths.opponents),
  venue: gated("venue", paths.venue),
  venues: gated("venues", paths.venues),
  sportsSeasons: gated("sportsSeasons", paths.sportsSeasons),
  sport: gated("sport", paths.sport),
  competition: gated("competition", paths.competition),
  competitions: gated("competitions", paths.competitions),
  player: gated("player", paths.player),
  coach: gated("coach", paths.coach),
  players: gated("players", paths.players),
  song: gated("song", paths.song),
  songs: gated("songs", paths.songs),
  tickets: gated("tickets", paths.tickets),
  posters: gated("posters", paths.posters),
  library: gated("library", paths.library),
  libraryItem: gated("libraryItem", paths.libraryItem),
  titles: gated("titles", paths.titles),
  cabinet: gated("cabinet", paths.cabinet),
} as const;

/**
 * A Maccabi player's page address, or null when he has none (`has_page` false: never in an
 * official game, so the address would be a 404). Callers render the name bare on null
 * (`NameLink`), never muted text.
 */
export function playerHref(person: { id: number; has_page: boolean }): string | null {
  return person.has_page ? links.player(person.id) : null;
}

/**
 * A Maccabi head coach's page address, or null when he has none. `has_page` of a person shown as
 * a coach is of his coach page, never of a player page.
 */
export function coachHref(person: { id: number; has_page: boolean }): string | null {
  return person.has_page ? links.coach(person.id) : null;
}

/**
 * A venue's page address, or null when the place has none (the API's `venue_page_id`): an unknown
 * place, or one with friendlies only. Callers render the name bare on null.
 */
export function venueHref(sport: Sport, pageId: number | null): string | null {
  return pageId === null ? null : links.venue(sport, pageId);
}

/**
 * A competition's page address, or null when it has none (the API's `competition_page_id`): an
 * unofficial one. Callers render the name bare on null.
 */
export function competitionHref(sport: Sport, pageId: number | null): string | null {
  return pageId === null ? null : links.competition(sport, pageId);
}

/**
 * An opponent's page address, or null when it has none: a friendly-only club (`has_page` false),
 * or the unknown club `לא ידוע`. Callers render the name bare on null, never muted text.
 */
export function opponentHref(
  sport: Sport,
  team: { id: number; name: string },
  hasPage = true,
): string | null {
  return hasPage && team.name !== UNKNOWN ? links.opponent(sport, team.id) : null;
}
