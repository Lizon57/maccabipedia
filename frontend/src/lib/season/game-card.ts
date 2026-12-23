// One game as a card (T31), as data. It takes the game and the sport only, no season, so the
// other lists of games can reuse it. Pure, so the component and the tests share it.
import type { GameSummary, HomeAwayName, Sport } from "../api/types";
import { hebrewDate, scoreText } from "../format";
import {
  GAME_TITLE_LABEL,
  HOME_AWAY_LABEL,
  MACCABI_NAME,
  resultText,
  UNKNOWN,
  UNKNOWN_HOME_AWAY_NOTE,
} from "../labels";
import { links } from "../routes";

export type GameCardRow = {
  name: string;
  /** The opponent's name is not known: the name reads "לא ידוע", in the muted role. */
  unknown: boolean;
  /** null when the game has no score: the card shows "–". */
  score: number | null;
  winner: boolean;
  /** Maccabi's row: the title badge's trophy sits after the name when the game won a title. */
  trophy: boolean;
};

/** The card's bottom edge: a Maccabi win, a loss, or `plain` (a draw, or no result). */
export type GameCardEdge = "win" | "loss" | "plain";

export type GameCardModel = {
  id: number;
  /** The game page; null when it is not built (the card shows with no link). */
  href: string | null;
  date: string; // 29 באוגוסט 2021
  /** null when the wiki has no stage: the line stays, empty. */
  stage: string | null;
  /** Top, then bottom: the home team on top; Maccabi on top for neutral, radius and unknown. */
  rows: [GameCardRow, GameCardRow];
  /** "זכייה באליפות" / "זכייה בתואר" when the game won a title; null otherwise (no line). Told by
   * the API's `title` alone, never by the result. */
  title: string | null;
  edge: GameCardEdge;
  /** The muted line: "נייטרלי · הפסד בפנדלים"; null when there is nothing to say. */
  note: string | null;
  /** Screen readers only, after the visible text: "3:2 ניצחון", Maccabi first; the score
   * alone when the note already says the result. null with no score. */
  spoken: string | null;
};

// Home and away need no note: the order of the rows says it.
const HOME_AWAY_NOTE: Record<HomeAwayName, string | null> = {
  home: null,
  away: null,
  neutral: HOME_AWAY_LABEL.neutral,
  radius: HOME_AWAY_LABEL.radius,
};

/** A plain win, draw or loss is told by the scores and the winner; anything else is written. */
function resultInNote(game: GameSummary): boolean {
  return game.result === null || game.awarded !== null || game.penalties !== null;
}

function note(game: GameSummary): string | null {
  const place = game.home_away === null ? UNKNOWN_HOME_AWAY_NOTE : HOME_AWAY_NOTE[game.home_away];
  const parts = [place, resultInNote(game) ? resultText(game) : null].filter(
    (part) => part !== null,
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}

function spoken(game: GameSummary): string | null {
  if (game.score === null) return null;
  const score = scoreText(game.score);
  return resultInNote(game) ? score : `${score} ${resultText(game)}`;
}

export function gameCardModel(game: GameSummary, sport: Sport): GameCardModel {
  // By truthiness: an API that does not send `title` yet shows no badge, not an empty one.
  const title = game.title ? GAME_TITLE_LABEL[game.title] : null;
  const maccabi: GameCardRow = {
    name: MACCABI_NAME,
    unknown: false,
    score: game.score?.maccabi ?? null,
    winner: game.result === "win",
    trophy: title !== null,
  };
  const opponent: GameCardRow = {
    name: game.opponent.name,
    unknown: game.opponent.name === UNKNOWN,
    score: game.score?.opponent ?? null,
    winner: game.result === "loss",
    trophy: false,
  };
  return {
    id: game.id,
    href: links.game(sport, game.id),
    date: hebrewDate(game.played_on),
    stage: game.fixture || null,
    rows: game.home_away === "away" ? [opponent, maccabi] : [maccabi, opponent],
    title,
    edge: game.result === "win" || game.result === "loss" ? game.result : "plain",
    note: note(game),
    spoken: spoken(game),
  };
}
