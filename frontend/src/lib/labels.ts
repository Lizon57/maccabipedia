import type {
  AwardedName,
  HomeAwayName,
  PenaltiesName,
  ResultName,
  Sport,
  TitleName,
} from "./api/types";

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

/** The label of a game's home / away value; null (the wiki left it blank) is unknown, not a guess. */
export function homeAwayLabel(homeAway: HomeAwayName | null): string | null {
  return homeAway === null ? null : HOME_AWAY_LABEL[homeAway];
}

export const RESULT_LABEL: Record<ResultName, string> = {
  win: "ניצחון",
  draw: "תיקו",
  loss: "הפסד",
};

export const UNKNOWN = "לא ידוע";

export const MACCABI_NAME = "מכבי תל אביב";

/** Suffix after the result word: " טכני" for an awarded game, " בפנדלים" for penalties. */
const AWARDED_SUFFIX: Record<AwardedName, string> = { win: " טכני", loss: " טכני" };
const PENALTIES_SUFFIX: Record<PenaltiesName, string> = { won: " בפנדלים", lost: " בפנדלים" };

type ResultFields = {
  result: ResultName | null;
  awarded: AwardedName | null;
  penalties: PenaltiesName | null;
};

/** "ניצחון", "הפסד טכני", "ניצחון בפנדלים"; "תוצאה לא ידועה" when the game has no result. */
export function resultText({ result, awarded, penalties }: ResultFields): string {
  if (result === null) return "תוצאה לא ידועה";
  let text = RESULT_LABEL[result];
  if (awarded !== null) text += AWARDED_SUFFIX[awarded];
  if (penalties !== null) text += PENALTIES_SUFFIX[penalties];
  return text;
}

/** The word on a won shelf card: "אליפות" for a league, "זכייה" for any other competition. */
export const TITLE_LABEL: Record<TitleName, string> = {
  championship: "אליפות",
  trophy: "זכייה",
};

/** "35 משחקים רשמיים", "משחק רשמי אחד", "אין משחקים רשמיים". */
export function officialGamesText(count: number): string {
  if (count === 0) return "אין משחקים רשמיים";
  return count === 1 ? "משחק רשמי אחד" : `${count} משחקים רשמיים`;
}

/** "30 משחקים", "משחק אחד" (0 gives "0 משחקים"). */
export function gamesText(count: number): string {
  return count === 1 ? "משחק אחד" : `${count} משחקים`;
}

/** The word under the titles number: "תואר" for one, "תארים" otherwise. */
export function titlesWord(count: number): string {
  return count === 1 ? "תואר" : "תארים";
}
