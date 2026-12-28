// One game as a card (T31), as data. It takes the game and the sport only, no season, so the
// other lists of games can reuse it. Pure, so the component and the tests share it.
import type { GameSummary, Sport } from "./api/types";
import { hebrewDate, scoreText } from "./format";
import { decidedBy, GAME_TITLE_LABEL, MACCABI_NAME, resultText, UNKNOWN } from "./labels";
import { links } from "./routes";

export type GameCardRow = {
  name: string;
  /** The opponent's name is not known: the name reads "לא ידוע", in the muted role. */
  unknown: boolean;
  /** null when the game has no score: the card shows "–". */
  score: number | null;
  winner: boolean;
  /** The winner's row, when the score alone does not tell how: "ט׳", "בפנ׳". */
  decided: string | null;
  /** Maccabi's row: the title badge's trophy sits before the name when the game won a title. */
  trophy: boolean;
};

/** The card's bottom edge: a Maccabi win, a loss, or `plain` (a draw, or no result). */
export type GameCardEdge = "win" | "loss" | "plain";

export type GameCardModel = {
  id: number;
  /** The game page; null when it is not built (the card shows with no link). */
  href: string | null;
  date: string; // 29 באוגוסט 2021
  /** null when the wiki has no stage: the card has no line for it. */
  stage: string | null;
  /** Top, then bottom: the home team on top; Maccabi on top for neutral, radius and unknown. */
  rows: [GameCardRow, GameCardRow];
  /** "זכייה באליפות" / "זכייה בתואר" when the game won a title, for screen readers; null otherwise. Told by
   * the API's `title` alone, never by the result. */
  title: string | null;
  edge: GameCardEdge;
  /** Screen readers only, after the visible text: "3:2 ניצחון", "1:1 הפסד בפנדלים", Maccabi first;
   * the result alone with no score. */
  spoken: string;
};

function spoken(game: GameSummary): string {
  const result = resultText(game);
  return game.score === null ? result : `${scoreText(game.score)} ${result}`;
}

/** The card's line under the date: the stage; with `withCompetition` (a list that mixes
 * competitions) "competition, stage", or the competition alone with no stage. */
function stageLine(game: GameSummary, withCompetition: boolean): string | null {
  const stage = game.fixture || null;
  if (!withCompetition) return stage;
  return [game.competition.name, stage].filter(Boolean).join(", ") || null;
}

export function gameCardModel(
  game: GameSummary,
  sport: Sport,
  withCompetition = false,
): GameCardModel {
  // By truthiness: an API that does not send `title` yet shows no badge, not an empty one.
  const title = game.title ? GAME_TITLE_LABEL[game.title] : null;
  const maccabi: GameCardRow = {
    name: MACCABI_NAME,
    unknown: false,
    score: game.score?.maccabi ?? null,
    winner: game.result === "win",
    decided: game.result === "win" ? decidedBy(game) : null,
    trophy: title !== null,
  };
  const opponent: GameCardRow = {
    name: game.opponent.name,
    unknown: game.opponent.name === UNKNOWN,
    score: game.score?.opponent ?? null,
    winner: game.result === "loss",
    decided: game.result === "loss" ? decidedBy(game) : null,
    trophy: false,
  };
  return {
    id: game.id,
    href: links.game(sport, game.id),
    date: hebrewDate(game.played_on),
    stage: stageLine(game, withCompetition),
    rows: game.home_away === "away" ? [opponent, maccabi] : [maccabi, opponent],
    title,
    edge: game.result === "win" || game.result === "loss" ? game.result : "plain",
    spoken: spoken(game),
  };
}
