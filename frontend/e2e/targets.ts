// The one list of the site's pages (T128): `pages.spec.ts` checks every one (sound at each width,
// axe on a phone and a desktop), `large-text.spec.ts` the ones marked for a larger browser font.
// `weight.spec.ts` weighs every one, and `home.spec.ts` holds the progress board against the FIRST of
// each `page`: the one that has the most. A new kind of page adds its line here
// (`src/lib/routes.test.ts` fails without it).
import type { PageKind } from "../src/lib/routes";
import { paths, SAMPLE, songPath } from "./sample";

export type Target = {
  name: string;
  /** Its row in `src/lib/routes.ts`. */
  page: PageKind;
  /** What its files of tests are named after. */
  kind: string;
  path: () => Promise<string>;
  /** A season page whose axe check also runs with every section closed (one per sport). */
  closes?: boolean;
  /** The Windows subset (`@smoke`) runs the sound tests of these only. */
  smoke?: boolean;
  /** Also checked with a larger browser font: the title grows, or a game's names and score. */
  largeText?: "title" | "score";
};

const at = (path: string) => async () => path;

export const ALL: Target[] = [
  { name: "home", page: "home", kind: "home", path: at(paths.home()), largeText: "title" },
  { name: "football game 8254", page: "game", kind: "game", path: SAMPLE.fullGame, smoke: true },
  {
    name: "football game 23940",
    page: "game",
    kind: "game",
    path: SAMPLE.longListGame,
    largeText: "score",
  },
  // 105:103, a three-digit score in the hero's boxes.
  {
    name: "basketball game 55558",
    page: "game",
    kind: "game",
    path: SAMPLE.threeDigitGame,
    largeText: "score",
  },
  {
    name: "volleyball game 36517",
    page: "game",
    kind: "game",
    path: SAMPLE.volleyballGame,
    largeText: "score",
  },
  {
    name: "football season 1976-77",
    page: "season",
    kind: "season",
    path: at(SAMPLE.double),
    closes: true,
  },
  { name: "football season 1993-94", page: "season", kind: "season", path: at(SAMPLE.older) },
  {
    name: "football season 2021-22",
    page: "season",
    kind: "season",
    path: at(SAMPLE.newest),
    smoke: true,
    largeText: "title",
  },
  {
    name: "basketball season 1976-77",
    page: "season",
    kind: "season",
    path: at(SAMPLE.manyTables),
    closes: true,
  },
  {
    name: "volleyball season 2022-23",
    page: "season",
    kind: "season",
    path: at(paths.season("volleyball", "2022-23")),
    closes: true,
  },
  {
    name: "football player",
    page: "player",
    kind: "player",
    path: SAMPLE.striker,
    smoke: true,
    largeText: "title",
  },
  { name: "basketball player", page: "player", kind: "player", path: SAMPLE.barePlayer },
  { name: "football coach", page: "coach", kind: "coach", path: SAMPLE.coach, largeText: "title" },
  { name: "basketball coach", page: "coach", kind: "coach", path: SAMPLE.basketballCoach },
  {
    name: "football opponent of two names",
    page: "opponent",
    kind: "opponent",
    path: SAMPLE.twoNameClub,
    largeText: "title",
  },
  {
    name: "football opponent of one name",
    page: "opponent",
    kind: "opponent",
    path: SAMPLE.oneNameClub,
  },
  {
    name: "football venue of 8 games",
    page: "venue",
    kind: "venue",
    path: SAMPLE.busyVenue,
    largeText: "title",
  },
  { name: "football venue of 3 games", page: "venue", kind: "venue", path: SAMPLE.shortVenue },
  { name: "football venue of one game", page: "venue", kind: "venue", path: SAMPLE.oneGameVenue },
  {
    name: "football competition of 15 games",
    page: "competition",
    kind: "competition",
    path: SAMPLE.busyCompetition,
    largeText: "title",
  },
  {
    name: "volleyball competition of 3 games",
    page: "competition",
    kind: "competition",
    path: SAMPLE.shortCompetition,
  },
  {
    name: "football competition of one game",
    page: "competition",
    kind: "competition",
    path: SAMPLE.oneGameCompetition,
  },
  {
    name: "football song 900001",
    page: "song",
    kind: "song",
    path: () => songPath(SAMPLE.fullSongId),
    largeText: "title",
  },
  {
    name: "basketball song 900004",
    page: "song",
    kind: "song",
    path: () => songPath(SAMPLE.wordsSongId),
  },
  { name: "players: all", page: "players", kind: "players", path: at("/players?tab=all") },
  {
    name: "players: the squad",
    page: "players",
    kind: "players",
    path: at("/players"),
    largeText: "title",
  },
  {
    name: "players: the leaders",
    page: "players",
    kind: "players",
    path: at("/players?tab=leaders"),
  },
  {
    name: "songs portal",
    page: "songs",
    kind: "songs",
    path: at(paths.songs()),
    largeText: "title",
  },
  {
    name: "tickets portal",
    page: "tickets",
    kind: "tickets",
    path: at(paths.tickets()),
    largeText: "title",
  },
  {
    name: "posters portal",
    page: "posters",
    kind: "posters",
    path: at(paths.posters()),
    largeText: "title",
  },
  {
    name: "library",
    page: "library",
    kind: "library",
    path: at(paths.library()),
    largeText: "title",
  },
  {
    name: "a book of the library",
    page: "libraryItem",
    kind: "library",
    path: SAMPLE.libraryItem,
    largeText: "title",
  },
  {
    name: "seasons portal",
    page: "sportsSeasons",
    kind: "seasons",
    path: at(paths.sportsSeasons()),
    largeText: "title",
  },
  {
    name: "opponents portal",
    page: "opponents",
    kind: "opponents",
    path: at(paths.opponents()),
    largeText: "title",
  },
  {
    name: "venues portal",
    page: "venues",
    kind: "venues",
    path: at(paths.venues()),
    largeText: "title",
  },
  {
    name: "competitions list",
    page: "competitions",
    kind: "competitions",
    path: at(paths.competitions()),
    largeText: "title",
  },
  {
    name: "titles portal",
    page: "titles",
    kind: "titles",
    path: at(paths.titles()),
    largeText: "title",
  },
  {
    name: "game search",
    page: "gamesSearch",
    kind: "games-search",
    path: at(paths.gamesSearch()),
    largeText: "title",
  },
  {
    name: "game search, filtered",
    page: "gamesSearch",
    kind: "games-search",
    path: at(paths.gamesSearch({ result: "win", place: "home" })),
  },
  {
    name: "trophy cabinet",
    page: "cabinet",
    kind: "titles",
    path: at(paths.cabinet("basketball")),
    largeText: "title",
  },
];

// The gate narrows the list to the kinds of page it was named (T178).
const asked = process.env.E2E_PAGES?.split(" ");
export const TARGETS = asked ? ALL.filter((target) => asked.includes(target.kind)) : ALL;
