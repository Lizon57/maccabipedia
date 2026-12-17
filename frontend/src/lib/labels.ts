import type { GameSummary, HomeAwayName, ResultName, Sport } from "./api/types";

// Exhaustive over the generated unions: tsc fails when the API adds a value.
export const SPORT_LABEL: Record<Sport, string> = {
  football: "כדורגל",
  basketball: "כדורסל",
  volleyball: "כדורעף",
};

export const HOME_AWAY_LABEL: Record<HomeAwayName, string> = {
  home: "בית",
  away: "חוץ",
  neutral: "נייטרלי",
  radius: "רדיוס",
};

export const RESULT_LABEL: Record<ResultName, string> = {
  win: "ניצחון",
  draw: "תיקו",
  loss: "הפסד",
};

export const UNKNOWN = "לא ידוע";

/** "ניצחון", "הפסד בפנדלים", "ניצחון טכני"; UNKNOWN when the game has no result. */
export function resultText(game: Pick<GameSummary, "result" | "awarded" | "penalties">): string {
  if (game.result === null) return UNKNOWN;
  let text = RESULT_LABEL[game.result];
  if (game.awarded !== null) text += " טכני";
  if (game.penalties !== null) text += " בפנדלים";
  return text;
}
