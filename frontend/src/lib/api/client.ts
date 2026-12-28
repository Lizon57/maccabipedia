// The one API client. Server-side only: it reads process.env, and `server-only` makes
// `next build` and `next dev` fail on any "use client" file that reaches it (T36). Every call
// is uncached at Next (D68); the good answers are kept in memory by `kept.ts` (T18).
import "server-only";
import { cleanPath, log } from "../log";
import { API_BASE_URL } from "./base-url";
import { anyAnswer, currentAnswer, isKeepable, type Keeping, keeping, kept } from "./kept";
import { currentRequestId, REQUEST_ID_HEADER } from "./request-id";
import type {
  CurrentSquad,
  GameDetail,
  Menu,
  OpponentPage,
  PlayerLeaders,
  PlayerList,
  PlayerPage,
  PlayerTitles,
  SeasonGames,
  SongList,
  SongPage,
  Sport,
  TitlesPage,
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

/** What the menu needs: each sport's newest seasons. The API always has it, so a 404 is a failure. */
export async function getMenu(): Promise<Menu> {
  const body = await getJson<Menu>("/api/menu");
  if (body === null)
    throw new ApiError("API returned 404 for the menu", 404, `${API_BASE_URL}/api/menu`, "");
  return body;
}

/** The players portal's three answers (T44), one a tab. The sport must be validated by the caller;
 * the API has every sport, so a 404 is a failure. */
async function getPlayers<T>(
  sport: Sport,
  rest: "" | "/squad" | "/leaders" | "/titles",
): Promise<T> {
  const path = `/api/sports/${encodeURIComponent(sport)}/players${rest}`;
  const body = await getJson<T>(path);
  if (body === null)
    throw new ApiError("API returned 404 for the players", 404, `${API_BASE_URL}${path}`, "");
  return body;
}

export const getPlayerList = (sport: Sport): Promise<PlayerList> => getPlayers(sport, "");

export const getCurrentSquad = (sport: Sport): Promise<CurrentSquad> => getPlayers(sport, "/squad");

export const getPlayerLeaders = (sport: Sport): Promise<PlayerLeaders> =>
  getPlayers(sport, "/leaders");

/** The seven most titled players (T93), for the leaders' tab and the branch's cabinet. */
export const getPlayerTitles = (sport: Sport): Promise<PlayerTitles> =>
  getPlayers(sport, "/titles");

/** The ID must be validated by the caller (`parsePlayerId`). 404 gives null: no such person, or
 * one with no page (never in an official game). */
export function getPlayer(id: number): Promise<PlayerPage | null> {
  return getJson<PlayerPage>(`/api/players/${encodeURIComponent(String(id))}`);
}

/** The ID must be validated by the caller (`parseSongId`). 404 gives null. */
export function getSong(id: number): Promise<SongPage | null> {
  return getJson<SongPage>(`/api/songs/${encodeURIComponent(String(id))}`);
}

/** Every song as a light row (T50), newest first: the whole answer, kept like the menu, so a
 * filtered list still works with the API stopped. The API always has it, so a 404 is a failure. */
export async function getSongs(): Promise<SongList> {
  const body = await getJson<SongList>("/api/songs");
  if (body === null)
    throw new ApiError("API returned 404 for the songs", 404, `${API_BASE_URL}/api/songs`, "");
  return body;
}

/** What every titles page shows (T75), kept like the menu. The API always has it, so a 404 is a failure. */
export async function getTitles(): Promise<TitlesPage> {
  const body = await getJson<TitlesPage>("/api/titles");
  if (body === null)
    throw new ApiError("API returned 404 for the titles", 404, `${API_BASE_URL}/api/titles`, "");
  return body;
}
