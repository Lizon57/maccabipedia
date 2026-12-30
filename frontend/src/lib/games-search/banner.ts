// The game search's banner (T13): four slides that teach the search, each a drawing of the page's
// own parts (`components/games-search/guide.tsx`) and a button that runs its example. The words are
// the design's; the numbers and the clubs' group IDs are written by hand and counted again by
// `banner.test.ts`.
import type { Sport } from "../api/types";
import type { BannerSlide } from "../banner-slide";
import { latestSquadBand } from "../season/squad-photo";
import { type GamesAddress, gamesSearchPath } from "./address";

export const CLUBS = {
  telAviv: 595,
  jerusalem: 528,
  asher: 632,
} as const;

/** Slide 1: the picked club and three others with their official games. */
export const PICKED = "הפועל תל אביב";
export const OTHER_CLUBS = [
  { name: "מכבי חיפה", games: 231 },
  { name: "מכבי נתניה", games: 200 },
  { name: 'בית"ר ירושלים', games: 174 },
] as const;

/** Slide 2: a basketball search narrowed step by step. */
export const STEPS = [
  { text: "נגד הפועל ירושלים", games: 208 },
  { text: "+ בחוץ", games: 87 },
  { text: "+ שנגמרו בניצחון", games: 63 },
] as const;

/** Slide 3: the record against one volleyball club. */
export const DUEL = {
  title: "כדורעף נגד הפועל מטה אשר",
  games: 202,
  wins: 104,
  losses: 98,
} as const;

type Spec = {
  key: string;
  title: string;
  text: string;
  button: string;
  sport: Sport;
  example: GamesAddress;
};

const SPECS: readonly Spec[] = [
  {
    key: "sentence",
    title: "תגידו את זה במשפט",
    text: "הכחול מתחלף: לחצו על מילה כחולה, בחרו אחרת, והמשחקים מסתדרים לבד.",
    button: "מתחילים מהדרבי",
    sport: "football",
    example: { opponent: String(CLUBS.telAviv) },
  },
  {
    key: "plus",
    title: "כל פלוס מקרב לשער",
    text: "מוסיפים מפעל, מאמן, תוצאה או עונה, והרשימה מתקצרת עד שנשאר בדיוק מה שחיפשתם.",
    button: "נסו את זה בכדורסל",
    sport: "basketball",
    example: {
      sport: "basketball",
      opponent: String(CLUBS.jerusalem),
      place: "away",
      result: "win",
    },
  },
  {
    key: "record",
    title: "סוף לוויכוחים ביציע",
    text: "מתחת למשפט מחכים המאזן, המשחק הראשון והניצחון הגדול. עם מספרים קשה להתווכח.",
    button: "למאזן המלא",
    sport: "volleyball",
    example: { sport: "volleyball", opponent: String(CLUBS.asher) },
  },
  {
    key: "question",
    title: "שאלה לחימום",
    text: "כמה פעמים ניצחנו בחוץ במפעלים הבינלאומיים? קודם מנחשים, ורק אז לוחצים.",
    button: "לתשובה",
    sport: "football",
    example: { kind: "international", place: "away", result: "win" },
  },
];

export const EXAMPLES = SPECS.map(({ key, sport, example }) => ({ key, sport, example }));

/** A button's address lands on the search, under the banner. */
export function gamesSlides(): BannerSlide[] {
  return SPECS.map(({ sport, example, ...words }) => ({
    ...words,
    href: `${gamesSearchPath(example)}#results`,
    photo: latestSquadBand(sport),
    credit: null,
  }));
}
