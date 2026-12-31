// A row of a list of games (a club's page, later a ground's or a competition's), as strings, made
// of the API's game. It runs on the server for the first games and in the browser for the rest
// (T116), so it takes values only from `labels`, `format`, `routes` and the choice's row keys.
import type { ListedGame, Sport } from "../api/types";
import { scoreText, shortDate } from "../format";
import { homeAwayLabel, resultText } from "../labels";
import { links, opponentHref, venueHref } from "../routes";
import { competitionKey, placeKey, type RowKey } from "./choice";

/** The rows a closed list shows; the API sends as many of each view (`FIRST_GAMES`). */
export const FIRST_GAMES = 10;

export type GameRowModel = {
  id: number;
  href: string | null;
  /** The opponent's name at the time (the key of a name's view). */
  name: string;
  /** The opponent's page; null for the unknown club. */
  opponentHref: string | null;
  competition: RowKey;
  place: RowKey | null;
  date: string;
  /** "3:2", or "–" with no score. */
  score: string;
  win: boolean;
  /** The result in words, which tell how a game was decided: no mark beside the score. */
  words: string;
  competitionName: string;
  stage: string;
  /** null: unknown home / away. */
  placeLabel: string | null;
  /** null: unknown ground. */
  venue: string | null;
  /** The venue's page, when it has one (T148). */
  venueHref: string | null;
  season: string;
  seasonHref: string | null;
};

/** The place of a game as a row key: radius joins neutral; unknown has none. */
function placeOf(game: ListedGame): RowKey | null {
  switch (game.home_away) {
    case "home":
      return placeKey("home");
    case "away":
      return placeKey("away");
    case "neutral":
    case "radius":
      return placeKey("neutral");
    default:
      return null;
  }
}

export function gameRow(game: ListedGame, sport: Sport): GameRowModel {
  return {
    id: game.id,
    href: links.game(sport, game.id),
    name: game.opponent.name,
    opponentHref: opponentHref(sport, game.opponent),
    competition: competitionKey(game.competition_group_id),
    place: placeOf(game),
    date: shortDate(game.played_on),
    score: game.score === null ? "–" : scoreText(game.score),
    win: game.result === "win",
    words: resultText(game),
    competitionName: game.competition.name,
    stage: game.fixture ?? "",
    placeLabel: homeAwayLabel(game.home_away),
    venue: game.venue?.name ?? null,
    venueHref: venueHref(sport, game.venue_page_id),
    season: game.season.label,
    seasonHref: links.season(sport, game.season.slug),
  };
}
