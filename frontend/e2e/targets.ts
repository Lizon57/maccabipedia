// The one list of the site's pages (T128): `pages.spec.ts` checks every one (sound at each width,
// axe on a phone and a desktop), `large-text.spec.ts` the ones marked for a larger browser font.
// A new kind of page adds its line here.
import { paths, SAMPLE, songPath } from "./sample";
import type { KnownFinding } from "./sound";

export type Target = {
  name: string;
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

export const TARGETS: Target[] = [
  { name: "home", path: at(paths.home()), largeText: "title" },
  { name: "football game 8254", path: SAMPLE.fullGame, smoke: true },
  { name: "football game 23940", path: SAMPLE.longListGame, largeText: "score" },
  // 105:103, a three-digit score in the hero's boxes.
  { name: "basketball game 55558", path: SAMPLE.threeDigitGame, largeText: "score" },
  { name: "volleyball game 36517", path: SAMPLE.volleyballGame, largeText: "score" },
  { name: "football season 1976-77", path: at(SAMPLE.double), closes: true },
  { name: "football season 1993-94", path: at(SAMPLE.older) },
  { name: "football season 2021-22", path: at(SAMPLE.newest), smoke: true, largeText: "title" },
  { name: "basketball season 1976-77", path: at(SAMPLE.manyTables), closes: true },
  {
    name: "volleyball season 2022-23",
    path: at(paths.season("volleyball", "2022-23")),
    closes: true,
  },
  { name: "football player", path: SAMPLE.striker, smoke: true, largeText: "title" },
  { name: "basketball player", path: SAMPLE.barePlayer },
  { name: "football coach", path: SAMPLE.coach, largeText: "title" },
  { name: "basketball coach", path: SAMPLE.basketballCoach },
  { name: "football opponent of two names", path: SAMPLE.twoNameClub, largeText: "title" },
  { name: "football opponent of one name", path: SAMPLE.oneNameClub },
  { name: "football venue of 8 games", path: SAMPLE.busyVenue, largeText: "title" },
  { name: "football venue of 3 games", path: SAMPLE.shortVenue },
  { name: "football venue of one game", path: SAMPLE.oneGameVenue },
  { name: "football competition of 15 games", path: SAMPLE.busyCompetition, largeText: "title" },
  { name: "volleyball competition of 3 games", path: SAMPLE.shortCompetition },
  { name: "football competition of one game", path: SAMPLE.oneGameCompetition },
  { name: "football song 900001", path: () => songPath(SAMPLE.fullSongId), largeText: "title" },
  { name: "basketball song 900004", path: () => songPath(SAMPLE.wordsSongId) },
  { name: "players: the squad", path: at("/players"), largeText: "title" },
  { name: "players: the leaders", path: at("/players?tab=leaders") },
  { name: "players: all", path: at("/players?tab=all") },
  { name: "songs portal", path: at(paths.songs()), largeText: "title" },
  { name: "seasons portal", path: at(paths.sportsSeasons()), largeText: "title" },
  { name: "opponents portal", path: at(paths.opponents()), largeText: "title" },
  { name: "venues portal", path: at(paths.venues()), largeText: "title" },
  { name: "titles portal", path: at(paths.titles()), largeText: "title" },
  { name: "game search", path: at(paths.gamesSearch()), largeText: "title" },
  { name: "game search, filtered", path: at(paths.gamesSearch({ result: "win", place: "home" })) },
  { name: "trophy cabinet", path: at(paths.cabinet("basketball")), largeText: "title" },
];
