// The pages of the speed check (`pnpm dev --then speed`, T76) and their limits. Per page type the
// heaviest page of the committed data (picked by the size of its HTML, so the list does not grow with
// the wiki); the IDs are written by hand. `kb` and `requests` are limits of the FIRST visit (KB
// over the wire, requests of the page itself, prefetches apart): the measured number plus 10%, a null is not checked.
// `budgetKb` is the HTML budget (gzipped, T18/T32), printed only; a season page's is `SEASON_KB`.
// A changed export can move the heaviest page: pick again then, and set the limits from the new
// numbers plus 10%.

// The most a season page's HTML may be, gzipped (owner, T79). `season-size.mjs` (T84) checks every
// season page against it; a speed row below only prints it.
export const SEASON_KB = 40;

export const PAGES = [
  { path: "/", kb: 249, requests: 20 },
  { path: "/songs", kb: 872, requests: 47 },
  { path: "/songs/3849", kb: 279, requests: 21 }, // the CD cover
  { path: "/football/seasons/2025-26", budgetKb: SEASON_KB, kb: 284, requests: 20 },
  { path: "/football/games/12217", kb: 266, requests: 20 },
  { path: "/football/opponents/595", budgetKb: 32, kb: 287, requests: 20 },
  { path: "/basketball/seasons/2011-12", budgetKb: SEASON_KB, kb: 285, requests: 20 },
  { path: "/basketball/games/8739", kb: 265, requests: 20 },
  { path: "/basketball/opponents/533", budgetKb: 32, kb: 290, requests: 20 },
  { path: "/volleyball/seasons/2022-23", budgetKb: SEASON_KB, kb: 277, requests: 20 },
  { path: "/volleyball/games/5404", kb: 261, requests: 20 },
  { path: "/volleyball/opponents/632", budgetKb: 32, kb: 284, requests: 20 },
  { path: "/players/13458", budgetKb: 28, kb: 294, requests: 21 }, // Zahavi
  { path: "/players/12526", budgetKb: 28, kb: 300, requests: 21 }, // Sharp
];

// The script and style KB (gzipped) of one page per type on the SAMPLE, checked by
// `e2e/weight.spec.ts` in CI: the measured number plus 10%. A page that gets heavier fails there,
// before the speed check; raise a limit here only with a reason in the task.
export const WEIGHT_KB = {
  home: 189,
  songs: 196,
  song: 192,
  season: 196,
  game: 194,
  opponent: 199,
  player: 193,
};
