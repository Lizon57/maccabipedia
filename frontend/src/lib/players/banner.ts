// The players portal's banner (T44): every slide's words, photo and button in this one place. The
// photos are the wiki's squad photos (`lib/season/squad-photos.json`, T141); the words are the chosen
// design's, its numbers written by hand and counted again by `banner-numbers.test.ts`.
import type { Sport } from "../api/types";
import { bannerPicture } from "../pictures";
import { paths } from "../routes";
import squadPhotos from "../season/squad-photos.json";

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
  /** On a phone, and from 48rem, where the photo's right part is under the shade: its left edge
   * is the one that must cut no head. */
  focus: string;
  focusWide: string;
};

const SPECS: readonly Spec[] = [
  {
    sport: "football",
    season: "2024-25",
    title: "קבוצת 2024/25",
    text: "אלופת המדינה בכדורגל, עם גביע הטוטו ואלוף האלופים. ז׳ארקו לאזטיץ׳ הדריך את הקבוצה ב־55 משחקים.",
    button: "לעונת 2024/25",
    focus: "50% 45%",
    focusWide: "15% 12%",
  },
  {
    sport: "football",
    season: "1976-77",
    title: "הדאבל של 1976/77",
    text: "אליפות וגביע באותה עונה, עם יעקב גרונדמן על הקווים. 21 ניצחונות ורק 4 הפסדים.",
    button: "לעונת 1976/77",
    focus: "50% 0",
    focusWide: "30% 0",
  },
  {
    sport: "basketball",
    season: "1976-77",
    title: "אלופת אירופה 1977",
    text: "גביע אירופה לאלופות, אליפות וגביע: רלף קליין והקבוצה של 1976/77 לקחו הכול.",
    button: "לעונת 1976/77",
    focus: "40% 8%",
    focusWide: "15% 8%",
  },
  {
    sport: "basketball",
    season: "2003-04",
    title: "היורוליג של 2004",
    text: "51 ניצחונות ב־60 משחקים, ושלושה תארים: יורוליג, אליפות וגביע. המאמן: פיני גרשון.",
    button: "לעונת 2003/04",
    focus: "38% 15%",
    focusWide: "5% 15%",
  },
  {
    sport: "volleyball",
    season: "2025-26",
    title: "הכדורעף של 2025/26",
    text: "27 ניצחונות ב־35 משחקים, גמר הליגה וגמר הגביע, עם גל גלילי על הקווים.",
    button: "לעונת 2025/26",
    focus: "50% 0",
    focusWide: "40% 0",
  },
];

const SQUADS: Record<string, { file: string; sha1: string }> = squadPhotos;

/** The season's squad photo, or null when the list has none. */
function photoOfSeason(key: string) {
  const squad = SQUADS[key];
  return squad ? bannerPicture(`seasons/squads/${squad.file}`, undefined, squad.sha1) : null;
}

export function playersSlides(): PlayersSlide[] {
  return SPECS.map(({ sport, season, focus, focusWide, ...words }) => {
    const key = `${sport}-${season}`;
    const files = photoOfSeason(key);
    return {
      key,
      ...words,
      href: paths.season(sport, season),
      photo: files === null ? null : { ...files, focus, focusWide },
      credit: null,
    };
  });
}
