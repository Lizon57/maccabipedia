// The one API client. Server-side only: it reads process.env, and `server-only` makes
// `next build` and `next dev` fail on any "use client" file that reaches it (T36). Every call
// is uncached at Next (D68); the good answers are kept in memory by `kept.ts` (T18).
import "server-only";
import { cleanPath, log } from "../log";
import { API_BASE_URL } from "./base-url";
import { anyAnswer, currentAnswer, isKeepable, type Keeping, keeping, kept } from "./kept";
import { currentRequestId, REQUEST_ID_HEADER } from "./request-id";
import type {
  CoachPage,
  CompetitionList,
  CompetitionPage,
  CurrentSquad,
  GameDetail,
  GameSearch,
  LibraryList,
  LibraryPage,
  Menu,
  OpponentList,
  OpponentPage,
  PlayerLeaders,
  PlayerList,
  PlayerPage,
  PlayerTitles,
  SeasonGames,
  SeasonSummary,
  SongList,
  SongPage,
  Sport,
  TicketList,
  TitlesPage,
  VenueList,
  VenuePage,
} from "./types";

/** One call's whole budget, the body included: a hung API fails a page instead of hanging it. */
export const API_TIMEOUT_MS = 5000;

export class ApiError extends Error {
  readonly status: number;
  readonly url: string;
  readonly bodyStart: string;

  constructor(message: string, status: number, url: string, bodyStart: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.url = url;
    this.bodyStart = bodyStart;
  }
}

function failed(error: unknown, url: string, status = 0): ApiError {
  const timedOut = error instanceof Error && error.name === "TimeoutError";
  const reason = timedOut
    ? `no answer in ${API_TIMEOUT_MS} ms`
    : error instanceof Error
      ? error.message
      : String(error);
  return new ApiError(`API request failed: ${reason}`, status, url, "");
}

function parse<T>(text: string, url: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("API returned invalid JSON", 200, url, text.slice(0, 500));
  }
}

/** GET base + path. 404 gives null; any other failure (a timeout while reading the body too)
 * throws ApiError. A good answer is kept (`kept.ts`): used again while it is current, and when
 * the API fails; with the API not good (the gate says so) the API is never asked. */
async function getJson<T>(path: string): Promise<T | null> {
  const url = `${API_BASE_URL}${path}`;
  const mode = isKeepable(path) ? await keeping() : null;
  if (mode !== null) {
    const current = currentAnswer(path, mode, Date.now());
    if (current !== null) return parse<T>(current, url);
    if (mode.state === "down") {
      throw new ApiError("API is not available and no answer is kept", 0, url, "");
    }
  }
  try {
    return await fetchJson<T>(path, url, mode);
  } catch (error) {
    // The API failed: a kept answer of any version or age is better than no page.
    if (!(error instanceof ApiError) || mode === null) throw error;
    const old = anyAnswer(path);
    if (old === null) throw error;
    log(
      "warning",
      "kept_answer_used",
      `API failed, a kept answer is used: ${error.message} ${cleanPath(url)}`,
      {
        request_id: await currentRequestId(),
      },
    );
    return parse<T>(old, url);
  }
}

async function fetchJson<T>(path: string, url: string, mode: Keeping | null): Promise<T | null> {
  const asked = Date.now();
  const signal = AbortSignal.timeout(API_TIMEOUT_MS);
  // The page's ID goes to the API (T62); it splits no cache: the calls are no-store.
  const requestId = await currentRequestId();
  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(requestId === null ? {} : { [REQUEST_ID_HEADER]: requestId }),
      },
      signal,
    });
  } catch (error) {
    throw failed(error, url);
  }
  // The timeout covers the body: a read that stalls rejects like a failed fetch.
  const readText = async (): Promise<string> => {
    try {
      return await response.text();
    } catch (error) {
      throw failed(error, url, response.status);
    }
  };
  if (response.status === 404) {
    kept.delete(path);
    return null;
  }
  if (!response.ok) {
    const body = await readText();
    throw new ApiError(`API returned ${response.status}`, response.status, url, body.slice(0, 500));
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    const body = await readText();
    throw new ApiError(
      `API returned ${contentType || "no content-type"} instead of JSON`,
      response.status,
      url,
      body.slice(0, 500),
    );
  }
  const text = await readText();
  const body = parse<T>(text, url);
  if (mode?.state === "ok") kept.set(path, text, mode.version, asked);
  return body;
}

/** The sport must be validated by the caller (parseSport) and the ID too (parseGameId). */
export function getGame(sport: Sport, id: number): Promise<GameDetail | null> {
  return getJson<GameDetail>(
    `/api/sports/${encodeURIComponent(sport)}/games/${encodeURIComponent(String(id))}`,
  );
}

/** The sport and the slug must be validated by the caller (`parseSport`, `parseSeasonSlug`). 404 gives null. */
export function getSeasonGames(sport: Sport, slug: string): Promise<SeasonGames | null> {
  return getJson<SeasonGames>(
    `/api/sports/${encodeURIComponent(sport)}/seasons/${encodeURIComponent(slug)}`,
  );
}

/** The sport must be validated by the caller (`parseSport`) and the ID too (`parseOpponentId`).
 * 404 gives null: no such club, one of another sport, or one with no page (T19). */
export function getOpponent(sport: Sport, id: number): Promise<OpponentPage | null> {
  return getJson<OpponentPage>(
    `/api/sports/${encodeURIComponent(sport)}/opponents/${encodeURIComponent(String(id))}`,
  );
}

/** The sport and the ID must be validated by the caller (`parseSport`, `parseVenueId`). 404 gives
 * null: no such place, one of another sport, or one with no page (T148). */
export function getVenue(sport: Sport, id: number): Promise<VenuePage | null> {
  return getJson<VenuePage>(
    `/api/sports/${encodeURIComponent(sport)}/venues/${encodeURIComponent(String(id))}`,
  );
}

/** The sport and the ID must be validated by the caller (`parseSport`, `parseCompetitionId`). 404
 * gives null: no such competition, one of another sport, or one with no official game (T134). */
export function getCompetition(sport: Sport, id: number): Promise<CompetitionPage | null> {
  return getJson<CompetitionPage>(
    `/api/sports/${encodeURIComponent(sport)}/competitions/${encodeURIComponent(String(id))}`,
  );
}

/** The game search (T13); `query` is `apiQuery`'s, never empty, so the answer is not kept. 404
 * gives null: a value the sport's games do not have. */
export function searchGames(sport: Sport, query: string): Promise<GameSearch | null> {
  return getJson<GameSearch>(`/api/sports/${encodeURIComponent(sport)}/games?${query}`);
}

/** An answer the API always has (a whole list), so a 404 is a failure too. */
async function getAlways<T>(path: string): Promise<T> {
  const body = await getJson<T>(path);
  if (body === null)
    throw new ApiError(`API returned 404 for ${path}`, 404, `${API_BASE_URL}${path}`, "");
  return body;
}

/** Each sport's newest seasons, which the 404 page links. */
export const getMenu = (): Promise<Menu> => getAlways("/api/menu");

/** A sport's seasons, oldest first, each with its record and titles (T09). */
export const getSeasons = (sport: Sport): Promise<SeasonSummary[]> =>
  getAlways(`/api/sports/${encodeURIComponent(sport)}/seasons`);

/** Every club of the sport with a page, most games first (T58). */
export const getOpponents = (sport: Sport): Promise<OpponentList> =>
  getAlways(`/api/sports/${encodeURIComponent(sport)}/opponents`);

/** Every ticket and season card of the sport, newest first (T183). */
export const getTickets = (sport: Sport): Promise<TicketList> =>
  getAlways(`/api/sports/${encodeURIComponent(sport)}/tickets`);

/** Every game poster of the sport, newest first (T193). */
export const getPosters = (sport: Sport): Promise<TicketList> =>
  getAlways(`/api/sports/${encodeURIComponent(sport)}/posters`);

/** The library's books and films of both branches, newest first (T194). */
export const getLibrary = (): Promise<LibraryList> => getAlways("/api/library");

/** The ID must be validated by the caller (`parseLibraryId`). 404 gives null. */
export function getLibraryItem(id: number): Promise<LibraryPage | null> {
  return getJson<LibraryPage>(`/api/library/${encodeURIComponent(String(id))}`);
}

/** Every place of the sport's official games, most games first (T146). */
export const getVenues = (sport: Sport): Promise<VenueList> =>
  getAlways(`/api/sports/${encodeURIComponent(sport)}/venues`);

/** Every competition of the sport with an official game, most games first (T134). */
export const getCompetitions = (sport: Sport): Promise<CompetitionList> =>
  getAlways(`/api/sports/${encodeURIComponent(sport)}/competitions`);

/** The players portal's answers (T44), one a tab. The sport must be validated by the caller; the
 * API has every sport. */
const getPlayers = <T>(sport: Sport, rest: "" | "/squad" | "/leaders" | "/titles"): Promise<T> =>
  getAlways(`/api/sports/${encodeURIComponent(sport)}/players${rest}`);

export const getPlayerList = (sport: Sport): Promise<PlayerList> => getPlayers(sport, "");

export const getCurrentSquad = (sport: Sport): Promise<CurrentSquad> => getPlayers(sport, "/squad");

export const getPlayerLeaders = (sport: Sport): Promise<PlayerLeaders> =>
  getPlayers(sport, "/leaders");

/** The five most titled players (T93), for the leaders' tab and the branch's cabinet. */
export const getPlayerTitles = (sport: Sport): Promise<PlayerTitles> =>
  getPlayers(sport, "/titles");

/** The ID must be validated by the caller (`parsePlayerId`). 404 gives null: no such person, or
 * one with no page (never in an official game). */
export function getPlayer(id: number): Promise<PlayerPage | null> {
  return getJson<PlayerPage>(`/api/players/${encodeURIComponent(String(id))}`);
}

/** A head coach's page (T135). The ID must be validated by the caller (`parsePlayerId`). 404
 * gives null: no such person, or one who led no official game. */
export function getCoach(id: number): Promise<CoachPage | null> {
  return getJson<CoachPage>(`/api/coaches/${encodeURIComponent(String(id))}`);
}

/** The ID must be validated by the caller (`parseSongId`). 404 gives null. */
export function getSong(id: number): Promise<SongPage | null> {
  return getJson<SongPage>(`/api/songs/${encodeURIComponent(String(id))}`);
}

/** Every song as a light row (T50), newest first: the whole answer, kept, so a
 * filtered list still works with the API stopped. */
export const getSongs = (): Promise<SongList> => getAlways("/api/songs");

/** What every titles page shows (T75), kept too. */
export const getTitles = (): Promise<TitlesPage> => getAlways("/api/titles");
