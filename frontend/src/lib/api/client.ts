// The one API client. Server-side only: it reads process.env, and `server-only` makes
// `next build` and `next dev` fail on any "use client" file that reaches it (T36). Every call
// is uncached (D68); cache tags will go here later.
import "server-only";
import { API_BASE_URL } from "./base-url";
import type { GameDetail, PlayerPage, SeasonGames, SeasonSummary, SongPage, Sport } from "./types";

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

/** GET base + path. 404 gives null; any other failure (a timeout while reading the body too)
 * throws ApiError. */
async function getJson<T>(path: string): Promise<T | null> {
  const url = `${API_BASE_URL}${path}`;
  const signal = AbortSignal.timeout(API_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      headers: { Accept: "application/json" },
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
  if (response.status === 404) return null;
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
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("API returned invalid JSON", response.status, url, text.slice(0, 500));
  }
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
    `/api/sports/${encodeURIComponent(sport)}/seasons/${encodeURIComponent(slug)}/games`,
  );
}

/** A sport's seasons with their records, in order of start year. */
export async function listSeasons(sport: Sport): Promise<SeasonSummary[]> {
  const path = `/api/sports/${encodeURIComponent(sport)}/seasons`;
  const body = await getJson<SeasonSummary[]>(path);
  if (body === null) {
    throw new ApiError("API returned 404 for the seasons list", 404, `${API_BASE_URL}${path}`, "");
  }
  return body;
}

/** The ID must be validated by the caller (`parsePlayerId`). 404 gives null: no such person, or
 * one with no page (never in an official game). */
export function getPlayer(id: number): Promise<PlayerPage | null> {
  return getJson<PlayerPage>(`/api/players/${encodeURIComponent(String(id))}`);
}

/** The ID must be validated by the caller (`parseSongId`). 404 gives null. */
export function getSong(id: number): Promise<SongPage | null> {
  return getJson<SongPage>(`/api/songs/${encodeURIComponent(String(id))}`);
}
