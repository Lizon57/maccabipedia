// The season page's games list as data: official games only, grouped by competition.
// Groups follow the shelf (the API sends `achievements` already in shelf order), then the
// other official competitions by their first game. Pure, so the page and the tests share it.
import type { GameSummary, SeasonGames } from "../api/types";
import { scoreText, shortDate } from "../format";
import { gamesText, homeAwayLabel, resultText } from "../labels";
import { links } from "../routes";

export type GameRow = {
  id: number;
  /** The game page; null when it is not built (the chip and the words show with no link). */
  href: string | null;
  date: string; // 18.09.1976
  fixture: string | null; // the stage; nothing when empty
  opponent: string;
  /** null when the wiki leaves it blank: the page shows "לא ידוע". */
  homeAway: string | null;
  score: GameSummary["score"];
  resultText: string;
  win: boolean; // from the API's `result`, awarded and penalty wins too
  venue: string | null;
  /** "הפועל עכו, 28.05.1977, 2:1 ניצחון": names the game, contains the visible text. */
  accessibleName: string;
};

export type GamesGroup = {
  competitionId: number;
  name: string;
  count: number;
  /** "ליגה לאומית · 30 משחקים" */
  heading: string;
  games: GameRow[];
};

function byDate(a: GameSummary, b: GameSummary): number {
  if (a.played_on !== b.played_on) return a.played_on < b.played_on ? -1 : 1;
  return a.id - b.id;
}

function row(game: GameSummary, data: SeasonGames): GameRow {
  const text = resultText(game);
  const date = shortDate(game.played_on);
  const score = game.score;
  const parts = [game.opponent.name, date, score ? `${scoreText(score)} ${text}` : text];
  return {
    id: game.id,
    href: links.game(data.sport, game.id),
    date,
    fixture: game.fixture,
    opponent: game.opponent.name,
    homeAway: homeAwayLabel(game.home_away),
    score,
    resultText: text,
    win: game.result === "win",
    venue: game.venue?.name ?? null,
    accessibleName: parts.join(", "),
  };
}

export function seasonGamesModel(data: SeasonGames): GamesGroup[] {
  const official = data.games.filter((game) => game.competition.official).sort(byDate);

  const byCompetition = new Map<number, GameSummary[]>();
  for (const game of official) {
    const list = byCompetition.get(game.competition.id) ?? [];
    list.push(game);
    byCompetition.set(game.competition.id, list);
  }

  // Shelf order first; a shelf competition with no games has no group. Then the rest, in
  // the order of their first game (the Map keeps insertion order, and games are by date).
  const order: number[] = [];
  for (const entry of data.achievements) {
    if (byCompetition.has(entry.competition.id) && !order.includes(entry.competition.id)) {
      order.push(entry.competition.id);
    }
  }
  for (const id of byCompetition.keys()) {
    if (!order.includes(id)) order.push(id);
  }

  return order.map((id) => {
    const games = byCompetition.get(id) ?? [];
    const name = games[0]?.competition.name ?? "";
    return {
      competitionId: id,
      name,
      count: games.length,
      heading: `${name} · ${gamesText(games.length)}`,
      games: games.map((game) => row(game, data)),
    };
  });
}
