// The one API client. Server-side only: it reads process.env and must not be imported by a
// "use client" file. Every call is uncached (D68); cache tags will go here later.
import type { SeasonGamesResponse, Sport } from "./types";

// next.config.ts repeats this default for the /api rewrite.
export const API_BASE_URL = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000";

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

/** GET base + path. 404 gives null; any other failure throws ApiError. */
async function getJson<T>(path: string): Promise<T | null> {
  const url = `${API_BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ApiError(`API request failed: ${reason}`, 0, url, "");
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(`API returned ${response.status}`, response.status, url, body.slice(0, 500));
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    const body = await response.text();
    throw new ApiError(
      `API returned ${contentType || "no content-type"} instead of JSON`,
      response.status,
      url,
      body.slice(0, 500),
    );
  }
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("API returned invalid JSON", response.status, url, text.slice(0, 500));
  }
}

/** The sport and the season slug must be validated by the caller (see lib/params.ts). */
export function getSeasonGames(
  sport: Sport,
  seasonSlug: string,
): Promise<SeasonGamesResponse | null> {
  return getJson<SeasonGamesResponse>(
    `/api/sports/${encodeURIComponent(sport)}/seasons/${encodeURIComponent(seasonSlug)}/games`,
  );
}
