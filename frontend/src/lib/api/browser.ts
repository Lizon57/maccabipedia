// The browser's own calls to the API, through the `/api/*` rewrite (D32): what a page asks for
// only on a press. No `server-only` and no env, unlike `client.ts`. The API logs the call; the
// browser logs nothing.
import type { GameChoices, GameList, LeaderFull, PlayerLeadersFull, PlayerTitles } from "./types";

/** One call's whole budget, the body included. */
export const BROWSER_TIMEOUT_MS = 5000;

/** GET an address of the API. Any failure throws: no network, too slow, a status that is not OK
 * (a 404 too), or a body that is not JSON. */
async function getJson<T>(address: string): Promise<T> {
  const response = await fetch(address, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(BROWSER_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`API returned ${response.status}`);
  if (!(response.headers.get("content-type") ?? "").includes("application/json")) {
    throw new Error("API did not return JSON");
  }
  return (await response.json()) as T;
}

/** Everyone of one list of the leaders (T97), at the address the card was given. */
export function getLeaderList(address: string): Promise<LeaderFull | PlayerLeadersFull> {
  return getJson<LeaderFull | PlayerLeadersFull>(address);
}

/** Every game of a list of games (T116), at the address the page was given. */
export function getGameList(address: string): Promise<GameList> {
  return getJson<GameList>(address);
}

/** Everyone with a title (T93), at the address the block was given. */
export function getTitledPlayers(address: string): Promise<PlayerTitles> {
  return getJson<PlayerTitles>(address);
}

/** A long filter's whole list of the game search (T13), at its address with the other filters. */
export function getGameChoices(address: string): Promise<GameChoices> {
  return getJson<GameChoices>(address);
}
