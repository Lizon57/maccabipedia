// The game search's banner (T13): four slides that teach the search, each a drawing of the page's
// own parts (`components/games-search/guide.tsx`) and a button that runs its example. The words are
// the design's; the numbers and the clubs' group IDs are written by hand and counted again by
// `banner.test.ts`. The photos (T163) are crowds and celebrations of the songs and titles portals'
// banners, not squads: a drawing over a squad hides its faces.
import type { BandPhoto, BannerSlide } from "../banner-slide";
import { bannerPicture } from "../pictures";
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
  photo: BandPhoto | null;
  example: GamesAddress;
};

/** `sourceWidth` is given for a stored picture no wider than our widest banner. */
const photo = (name: string, focus: string, focusWide: string, sourceWidth?: number) => {
  const files = bannerPicture(name, sourceWidth);
  return files === null ? null : { ...files, focus, focusWide };
};

const specs = (): readonly Spec[] => [
  {
    key: "sentence",
    title: "תגידו את זה במשפט",
    text: "לחצו על מילה כחולה, בחרו אחרת, והמשחקים מתחלפים מיד.",
    button: "מתחילים מהדרבי",
    photo: photo("songs/banner/stands-2019.webp", "50% 35%", "30% 35%", 1280),
    example: { opponent: String(CLUBS.telAviv) },
  },
  {
    key: "plus",
    title: "כל פלוס מקרב לסל",
    text: "מוסיפים מקום, תוצאה, מאמן או עונה, והרשימה מתקצרת עד שנשאר בדיוק מה שחיפשתם.",
    button: "נסו את זה בכדורסל",
    photo: photo("titles/banner/basketball-740.webp", "50% 20%", "50% 20%", 740),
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
    photo: photo("titles/banner/volleyball.jpg", "50% 25%", "40% 25%"),
    example: { sport: "volleyball", opponent: String(CLUBS.asher) },
  },
  {
    key: "question",
    title: "שאלה לחימום",
    text: "כמה פעמים ניצחנו בחוץ במפעלים הבינלאומיים? קודם מנחשים, ורק אז לוחצים.",
    button: "לתשובה",
    photo: photo("songs/banner/flags-2019.webp", "50% 60%", "50% 60%", 1280),
    example: { kind: "international", place: "away", result: "win" },
  },
];

/** A button's address lands on the search, under the banner. */
export function gamesSlides(): BannerSlide[] {
  return specs().map(({ example, ...shown }) => ({
    ...shown,
    href: `${gamesSearchPath(example)}#results`,
    credit: null,
  }));
}
