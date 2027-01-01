// Finding things in the sample (D111): a game or a player by what the wiki calls it, never by
// an ID, because adding a row to the sample moves the IDs.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { SAMPLE_FOLDER_ENV } from "../../scripts/build-folder.mjs";
import type {
  GameDetail,
  GameSummary,
  LibraryList,
  SeasonGames,
  SeasonSummary,
  SongPage,
  Sport,
} from "../src/lib/api/types";
import { paths } from "../src/lib/routes";

const WEB = (process.env.WEB_URL ?? "").replace(/\/$/, "");
/** The data the servers run on, built at their start. */
const DATA = path.join(
  import.meta.dirname,
  "..",
  "..",
  "backend",
  process.env[SAMPLE_FOLDER_ENV] ?? "",
  "data",
);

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
    const list = await api<SeasonGames>(`/sports/${sport}/seasons/${season.slug}`);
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

/** The address of the opponent page of a game's opponent: the club's group ID, as the game says. */
export async function opponentPath(sport: Sport, wikiPageId: number): Promise<string> {
  return paths.opponent(sport, (await gameDetail(sport, wikiPageId)).opponent.id);
}

/** The address of the venue page of the place a game was played at. */
export async function venuePath(sport: Sport, wikiPageId: number): Promise<string> {
  const id = (await gameDetail(sport, wikiPageId)).venue_page_id;
  if (id === null) throw new Error(`game ${wikiPageId} is at no venue with a page`);
  return paths.venue(sport, id);
}

/** The address of the competition page of the competition a game was played in. */
export async function competitionPath(sport: Sport, wikiPageId: number): Promise<string> {
  const id = (await gameDetail(sport, wikiPageId)).competition_page_id;
  if (id === null) throw new Error(`game ${wikiPageId} is of no competition with a page`);
  return paths.competition(sport, id);
}

/** The address a member row of a renamed club would have: the ID of the club's second name, which
 * is not the group's own ID, so it has no page. `name` is the second name. */
export async function memberOpponentPath(name: string): Promise<string> {
  const file = path.join(DATA, "static", "football", "teams.json");
  const teams = JSON.parse(await readFile(file, "utf8")) as {
    id: number;
    name: string;
    group_id: number;
  }[];
  const member = teams.find((team) => team.name === name && team.id !== team.group_id);
  if (member === undefined) throw new Error(`no member row named "${name}" in the sample`);
  return paths.opponent("football", member.id);
}

/** The address of a player who played in a game, found by his name in its lineups. */
export async function playerPath(sport: Sport, wikiPageId: number, name: string): Promise<string> {
  const detail = await gameDetail(sport, wikiPageId);
  const lines = detail.boxscore?.sides.flatMap((side) => side.players) ?? [];
  const line = lines.find((entry) => entry.person.name === name && entry.person.has_page);
  if (line === undefined) throw new Error(`no player "${name}" with a page in game ${wikiPageId}`);
  return paths.player(line.person.id);
}

/** The address of Maccabi's head coach in a game. */
export async function coachPath(sport: Sport, wikiPageId: number): Promise<string> {
  const detail = await gameDetail(sport, wikiPageId);
  const coach = detail.boxscore?.sides.find((side) => side.side === "maccabi")?.coach;
  if (!coach?.has_page) throw new Error(`no coach with a page in game ${wikiPageId}`);
  return paths.coach(coach.id);
}

export { paths };

/** The address of a book or a film of the library, by its name. */
export async function libraryPath(name: string): Promise<string> {
  const { items } = await api<LibraryList>("/library");
  const item = items.find((one) => one.name === name);
  if (item === undefined) throw new Error(`no item ${name} in the library`);
  return paths.libraryItem(item.id);
}

/** The address of a song by its wiki page (a song has no list to look in): the sample's
 * `ids.json` gives its ID. */
export async function songPath(wikiPageId: number): Promise<string> {
  const file = path.join(DATA, "ids.json");
  const ids = JSON.parse(await readFile(file, "utf8")) as Record<string, number>;
  const id = ids[`song:wiki:${wikiPageId}`];
  if (id === undefined) throw new Error(`no song with wiki page ${wikiPageId} in the sample`);
  return paths.song(id);
}

/** The API's answer for a song of the sample, by its wiki page. */
export async function songPage(wikiPageId: number): Promise<SongPage> {
  const address = await songPath(wikiPageId);
  return api<SongPage>(address);
}

/** The places of the sample that more than one spec uses, by why a test wants them. A game, a
 * player or a club is found when asked (its ID is the API's). */
export const SAMPLE = {
  /** Football's double season: games of two kinds, notes, tables, collectibles and songs. */
  double: paths.season("football", "1976-77"),
  /** Football's newest season: a long squad with its staff, and international games. */
  newest: paths.season("football", "2021-22"),
  /** An older season, which the menu does not link. */
  older: paths.season("football", "1993-94"),
  /** A season whose goals are known in too few games, and no card in any. */
  fewFacts: paths.season("football", "1947-48"),
  /** A season of two years, with the same cup won twice. */
  twoYears: paths.season("football", "1966-68"),
  /** A season with several tables. */
  manyTables: paths.season("basketball", "1976-77"),
  /** A basketball season whose leaders and numbers have lists of every kind. */
  statsSeason: paths.season("basketball", "2011-12"),
  /** A volleyball season that ends in a promotion. */
  promotion: paths.season("volleyball", "1972-73"),
  /** A volleyball season with a table row of unknown numbers. */
  unknownNumbers: paths.season("volleyball", "1976-77"),
  /** The football game with everything: lineups, coaches, a timeline with six goals. */
  fullGame: () => gamePath("football", 8254),
  /** A game whose club has more players than the leaders send at once. */
  longListGame: () => gamePath("football", 23940),
  /** A basketball game of a three-digit score, with full statistics. */
  threeDigitGame: () => gamePath("basketball", 55558),
  volleyballGame: () => gamePath("volleyball", 36517),
  /** The player with everything: a career, songs, an album and notes. */
  striker: () => playerPath("football", 8254, "חלוץ"),
  /** A basketball player with a number to him and nothing else: no song, no album. */
  barePlayer: () => playerPath("basketball", 52229, "שחקן 2"),
  /** A coach of 9 games: high points, titles and a career. */
  coach: () => coachPath("football", 8254),
  /** A basketball coach of 10 games: team numbers and best games. */
  basketballCoach: () => coachPath("basketball", 53942),
  /** A club that changed its name. */
  twoNameClub: () => opponentPath("football", 8255),
  oneNameClub: () => opponentPath("football", 8254),
  /** A club of 12 games (two cup games, the oldest), more than a page sends at first. */
  longGamesClub: () => opponentPath("volleyball", 9303101),
  /** A place of 8 games: leaders, games to remember and a contents list. */
  busyVenue: () => venuePath("football", 23940),
  /** A place of 3 games: the balance table and the games. */
  shortVenue: () => venuePath("football", 9000003),
  /** A place of one game. */
  oneGameVenue: () => venuePath("football", 23936),
  /** A basketball place of 11 games, more than a page sends at first. */
  longGamesVenue: () => venuePath("basketball", 53942),
  /** A league of 15 games in 3 seasons: leaders, games to remember and a contents list. */
  busyCompetition: () => competitionPath("football", 8963),
  /** A competition of 3 games: the seasons, the balance table and the games. */
  shortCompetition: () => competitionPath("volleyball", 47667),
  /** The State Cup: one game and three won seasons, so it has the switch. */
  oneGameCompetition: () => competitionPath("football", 8273),
  /** A basketball league of 11 games, more than a page sends at first, under two names. */
  longGamesCompetition: () => competitionPath("basketball", 53942),
  /** The book with everything: a player, a text with a quote, and one more on its shelf. */
  libraryItem: () => libraryPath("ספר של חלוץ"),
  /** The song with everything: chords, tabs, notes, sources and a video. */
  fullSongId: 900001,
  /** A song of words only, one line very long. */
  wordsSongId: 900004,
};
