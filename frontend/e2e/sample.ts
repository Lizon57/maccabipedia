// Finding things in the sample (D111): a game or a player by what the wiki calls it, never by
// an ID, because adding a row to the sample moves the IDs.
import type {
  GameDetail,
  GameSummary,
  SeasonGames,
  SeasonSummary,
  Sport,
} from "../src/lib/api/types";
import { paths } from "../src/lib/routes";

const WEB = (process.env.WEB_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");

async function api<T>(path: string): Promise<T> {
  const response = await fetch(`${WEB}/api${path}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.json()) as T;
}

// One lookup per sport and worker: the details of every game, kept by wiki page.
const games = new Map<Sport, Promise<Map<number, GameDetail>>>();

async function loadGames(sport: Sport): Promise<Map<number, GameDetail>> {
  const found = new Map<number, GameDetail>();
  for (const { season } of await api<SeasonSummary[]>(`/sports/${sport}/seasons`)) {
    const list = await api<SeasonGames>(`/sports/${sport}/seasons/${season.slug}/games`);
    const details = await Promise.all(
      list.games.map((game: GameSummary) => api<GameDetail>(`/sports/${sport}/games/${game.id}`)),
    );
    for (const detail of details) found.set(detail.wiki_page_id, detail);
  }
  return found;
}

/** A game of the sample by its wiki page ID (the first number of its row in the raw fixture). */
export async function gameDetail(sport: Sport, wikiPageId: number): Promise<GameDetail> {
  let loaded = games.get(sport);
  if (loaded === undefined) {
    loaded = loadGames(sport);
    games.set(sport, loaded);
  }
  const detail = (await loaded).get(wikiPageId);
  if (detail === undefined) throw new Error(`no ${sport} game with wiki page ${wikiPageId}`);
  return detail;
}

/** The address of a game by its wiki page. */
export async function gamePath(sport: Sport, wikiPageId: number): Promise<string> {
  return paths.game(sport, (await gameDetail(sport, wikiPageId)).id);
}

/** The address of a player who played in a game, found by his name in its lineups. */
export async function playerPath(sport: Sport, wikiPageId: number, name: string): Promise<string> {
  const detail = await gameDetail(sport, wikiPageId);
  const lines = detail.boxscore?.sides.flatMap((side) => side.players) ?? [];
  const line = lines.find((entry) => entry.person.name === name && entry.person.has_page);
  if (line === undefined) throw new Error(`no player "${name}" with a page in game ${wikiPageId}`);
  return paths.player(line.person.id);
}

export { paths };
