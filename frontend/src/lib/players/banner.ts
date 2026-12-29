// The players portal's banner (T44): every slide's words, photo and button in this one place. The
// photos are the wiki's squad photos (`lib/season/squad-photo.ts`, T141); the words are the chosen
// design's, its numbers written by hand and counted again by `banner-numbers.test.ts`.
import type { Sport } from "../api/types";
import { paths } from "../routes";
import { squadBand } from "../season/squad-photo";

export type PlayersSlide = {
  key: string;
  title: string;
  text: string;
  button: string;
  href: string;
  photo: { src: string; srcSet: string; focus: string; focusWide: string } | null;
  credit: null;
};

type Spec = {
  sport: Sport;
  season: string;
  title: string;
  text: string;
  button: string;
};

const SPECS: readonly Spec[] = [
  {
    sport: "football",
    season: "2024-25",
    title: "קבוצת 2024/25",
    text: "אלופת המדינה בכדורגל, עם גביע הטוטו ואלוף האלופים. ז׳ארקו לאזטיץ׳ הדריך את הקבוצה ב־55 משחקים.",
    button: "לעונת 2024/25",
  },
  {
    sport: "football",
    season: "1976-77",
    title: "הדאבל של 1976/77",
    text: "אליפות וגביע באותה עונה, עם יעקב גרונדמן על הקווים. 21 ניצחונות ורק 4 הפסדים.",
    button: "לעונת 1976/77",
  },
  {
    sport: "basketball",
    season: "1976-77",
    title: "אלופת אירופה 1977",
    text: "גביע אירופה לאלופות, אליפות וגביע: רלף קליין והקבוצה של 1976/77 לקחו הכול.",
    button: "לעונת 1976/77",
  },
  {
    sport: "basketball",
    season: "2003-04",
    title: "היורוליג של 2004",
    text: "51 ניצחונות ב־60 משחקים, ושלושה תארים: יורוליג, אליפות וגביע. המאמן: פיני גרשון.",
    button: "לעונת 2003/04",
  },
  {
    sport: "volleyball",
    season: "2025-26",
    title: "הכדורעף של 2025/26",
    text: "27 ניצחונות ב־35 משחקים, גמר הליגה וגמר הגביע, עם גל גלילי על הקווים.",
    button: "לעונת 2025/26",
  },
];

export function playersSlides(): PlayersSlide[] {
  return SPECS.map(({ sport, season, ...words }) => ({
    key: `${sport}-${season}`,
    ...words,
    href: paths.season(sport, season),
    photo: squadBand(sport, season),
    credit: null,
  }));
}
