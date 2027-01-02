// The competitions list's words (T134).
import type { Sport } from "../api/types";
import { formatNumber } from "../format";
import { gamesText, SPORT_LABEL } from "../labels";
import type { Words } from "../tile";

export const COMPETITIONS_TITLE = "מפעלים";
export const COMPETITIONS_BANNER_LABEL = "המפעלים של מכבי";
export const COMPETITIONS_DESCRIPTION =
  "כל המפעלים שבהם שיחקה מכבי תל אביב בכדורגל, בכדורסל ובכדורעף: הזכיות, העונות והמאזן בכל מפעל";

export const SORT_WON_LABEL = "הכי הרבה זכיות";

export const GROUP_TITLES = {
  local: "מפעלים מקומיים",
  international: "מפעלים בינלאומיים",
} as const;

export function competitionsCountText(count: number): string {
  return count === 1 ? "מפעל אחד" : `${formatNumber(count)} מפעלים`;
}

/** "11 מפעלים בכדורגל". */
export const bannerTitle = (count: number, sport: Sport): string =>
  `${competitionsCountText(count)} ב${SPORT_LABEL[sport]}`;

export const bannerButton = (sport: Sport): string => `כל המפעלים ב${SPORT_LABEL[sport]}`;

export function cardWonText(count: number): string {
  return count === 1 ? "זכייה אחת" : `${formatNumber(count)} זכיות`;
}

/** "סגנות אחת", "2 סגנויות": in a sentence. */
export const cardRunnerUpText = (count: number): string =>
  count === 1 ? "סגנות אחת" : `${formatNumber(count)} ${runnerUpWord(count)}`;
export const runnerUpWord = (count: number): string => (count === 1 ? "סגנות" : "סגנויות");
export const seasonsWord = (count: number): string => (count === 1 ? "עונה" : "עונות");

export const lastWonText = (season: string): Words => ["הזכייה האחרונה: ", { ltr: season }];

/** "הופענו בו 22 עונות, בלי זכייה". */
export const neverWonText = (seasons: number): string =>
  `הופענו בו ${seasons === 1 ? "עונה אחת" : `${formatNumber(seasons)} עונות`}, בלי זכייה`;

/** "הכי הרבה זכינו בליגת העל: 26 אליפויות ב־91 עונות." `ב` takes the name's article in. */
export function mostWonText(
  name: string,
  won: number,
  championships: boolean,
  seasons: number,
): string {
  const titles = championships
    ? won === 1
      ? "אליפות אחת"
      : `${formatNumber(won)} אליפויות`
    : cardWonText(won);
  const span = seasons === 1 ? "בעונה אחת" : `ב־${formatNumber(seasons)} עונות`;
  return `הכי הרבה זכינו ב${name.replace(/^ה/, "")}: ${titles} ${span}.`;
}

/** With nothing won in the branch. */
export const mostPlayedText = (name: string, games: number): string =>
  `הכי הרבה שיחקנו ב${name.replace(/^ה/, "")}: ${gamesText(games)}.`;
