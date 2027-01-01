// The one list of the site's pages (T128): `pages.spec.ts` checks every one (sound at each width,
// axe on a phone and a desktop), `large-text.spec.ts` the ones marked for a larger browser font.
// A new kind of page adds its line here, its `kind` with it: what its files of tests are named after.
import { paths, SAMPLE, songPath } from "./sample";
import type { KnownFinding } from "./sound";

export type Target = {
  name: string;
  kind: string;
  path: () => Promise<string>;
  /** A season page whose axe check also runs with every section closed (one per sport). */
  closes?: boolean;
  /** A known finding of the site (a rule, on the nodes it names only). */
  axeSkip?: KnownFinding[];
  /** The Windows subset (`@smoke`) runs the sound tests of these only. */
  smoke?: boolean;
  /** Also checked with a larger browser font: the title grows, or a game's names and score. */
  largeText?: "title" | "score";
};

const at = (path: string) => async () => path;

const ALL: Target[] = [
  { name: "home", kind: "home", path: at(paths.home()), largeText: "title" },
  { name: "football game 8254", kind: "game", path: SAMPLE.fullGame, smoke: true },
  { name: "football game 23940", kind: "game", path: SAMPLE.longListGame, largeText: "score" },
  // 105:103, a three-digit score in the hero's boxes.
  { name: "basketball game 55558", kind: "game", path: SAMPLE.threeDigitGame, largeText: "score" },
  { name: "volleyball game 36517", kind: "game", path: SAMPLE.volleyballGame, largeText: "score" },
  { name: "football season 1976-77", kind: "season", path: at(SAMPLE.double), closes: true },
  { name: "football season 1993-94", kind: "season", path: at(SAMPLE.older) },
  {
    name: "football season 2021-22",
    kind: "season",
    path: at(SAMPLE.newest),
    smoke: true,
    largeText: "title",
  },
  { name: "basketball season 1976-77", kind: "season", path: at(SAMPLE.manyTables), closes: true },
  {
    name: "volleyball season 2022-23",
    kind: "season",
    path: at(paths.season("volleyball", "2022-23")),
    closes: true,
  },
  {
    name: "football player",
    kind: "player",
    path: SAMPLE.striker,
    smoke: true,
    largeText: "title",
  },
  { name: "basketball player", kind: "player", path: SAMPLE.barePlayer },
  { name: "football coach", kind: "coach", path: SAMPLE.coach, largeText: "title" },
  { name: "basketball coach", kind: "coach", path: SAMPLE.basketballCoach },
  {
    name: "football opponent of two names",
    kind: "opponent",
    path: SAMPLE.twoNameClub,
    largeText: "title",
  },
  { name: "football opponent of one name", kind: "opponent", path: SAMPLE.oneNameClub },
  { name: "football venue of 8 games", kind: "venue", path: SAMPLE.busyVenue, largeText: "title" },
  { name: "football venue of 3 games", kind: "venue", path: SAMPLE.shortVenue },
  { name: "football venue of one game", kind: "venue", path: SAMPLE.oneGameVenue },
  {
    name: "football competition of 15 games",
    kind: "competition",
    path: SAMPLE.busyCompetition,
    largeText: "title",
  },
  { name: "volleyball competition of 3 games", kind: "competition", path: SAMPLE.shortCompetition },
  {
    name: "football competition of one game",
    kind: "competition",
    path: SAMPLE.oneGameCompetition,
  },
  {
    name: "football song 900001",
    kind: "song",
    path: () => songPath(SAMPLE.fullSongId),
    largeText: "title",
  },
  { name: "basketball song 900004", kind: "song", path: () => songPath(SAMPLE.wordsSongId) },
  { name: "players: the squad", kind: "players", path: at("/players"), largeText: "title" },
  { name: "players: the leaders", kind: "players", path: at("/players?tab=leaders") },
  { name: "players: all", kind: "players", path: at("/players?tab=all") },
  { name: "songs portal", kind: "songs", path: at(paths.songs()), largeText: "title" },
  { name: "tickets portal", kind: "tickets", path: at(paths.tickets()), largeText: "title" },
  { name: "posters portal", kind: "posters", path: at(paths.posters()), largeText: "title" },
  { name: "library", kind: "library", path: at(paths.library()), largeText: "title" },
  {
    name: "a book of the library",
    kind: "library",
    path: SAMPLE.libraryItem,
    largeText: "title",
  },
  { name: "seasons portal", kind: "seasons", path: at(paths.sportsSeasons()), largeText: "title" },
  { name: "opponents portal", kind: "opponents", path: at(paths.opponents()), largeText: "title" },
  { name: "venues portal", kind: "venues", path: at(paths.venues()), largeText: "title" },
  {
    name: "competitions list",
    kind: "competitions",
    path: at(paths.competitions()),
    largeText: "title",
  },
  { name: "titles portal", kind: "titles", path: at(paths.titles()), largeText: "title" },
  { name: "game search", kind: "games-search", path: at(paths.gamesSearch()), largeText: "title" },
  {
    name: "game search, filtered",
    kind: "games-search",
    path: at(paths.gamesSearch({ result: "win", place: "home" })),
  },
  {
    name: "trophy cabinet",
    kind: "titles",
    path: at(paths.cabinet("basketball")),
    largeText: "title",
  },
];

// The gate narrows the list to the kinds of page it was named (T178).
const asked = process.env.E2E_PAGES?.split(" ");
export const TARGETS = asked ? ALL.filter((target) => asked.includes(target.kind)) : ALL;
