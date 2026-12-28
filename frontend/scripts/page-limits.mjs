// The pages of the speed check (`pnpm dev --then speed`, T76) and their limits. Per page type the
// heaviest page of the committed data (picked by the size of its HTML, so the list does not grow with
// the wiki); the IDs are written by hand. `kb` and `requests` are limits of the FIRST visit (KB
// over the wire, requests of the page itself, prefetches apart): the measured number plus 10%, a null is not checked.
// One of the requests is the tab icon (T70). Season and opponent pages went from 20 to 21 on 2026-12-28: the
// bundler splits the blocks more pages now share into one more small file, with the KB inside the limit.
// `budgetKb` is the HTML limit (gzipped): a page over it fails (T57), it is `HTML_KB` for season,
// opponent and player pages.
// A changed export can move the heaviest page: pick again then, and set the limits from the new
// numbers plus 10%.

// The most the HTML of a season, opponent or player page may be, gzipped (owner, T79; one limit
// for the three since T57). `season-size.mjs` (T84) checks every season page against it; a speed
// row below fails above it.
export const HTML_KB = 40;

export const PAGES = [
  { path: "/", kb: 249, requests: 20 },
  { path: "/songs", kb: 872, requests: 47 },
  { path: "/titles", budgetKb: HTML_KB, kb: 553, requests: 22 },
  { path: "/basketball/titles", budgetKb: HTML_KB, kb: 327, requests: 19 }, // the heaviest cabinet: 58 championships
  { path: "/songs/3849", kb: 279, requests: 21 }, // the CD cover
  { path: "/football/seasons/2025-26", budgetKb: HTML_KB, kb: 284, requests: 21 },
  { path: "/football/games/12217", kb: 266, requests: 21 },
  { path: "/football/opponents/595", budgetKb: HTML_KB, kb: 287, requests: 21 },
  { path: "/basketball/seasons/2011-12", budgetKb: HTML_KB, kb: 285, requests: 21 },
  { path: "/basketball/games/8739", kb: 265, requests: 21 },
  { path: "/basketball/opponents/533", budgetKb: HTML_KB, kb: 290, requests: 21 },
  { path: "/volleyball/seasons/2022-23", budgetKb: HTML_KB, kb: 277, requests: 21 },
  { path: "/volleyball/games/5404", kb: 261, requests: 21 },
  { path: "/volleyball/opponents/632", budgetKb: HTML_KB, kb: 284, requests: 21 },
  { path: "/players", budgetKb: HTML_KB, kb: 841, requests: 28 }, // the squad
  { path: "/players?tab=leaders", budgetKb: HTML_KB, kb: 840, requests: 27 },
  { path: "/players?tab=all", budgetKb: HTML_KB, kb: 844, requests: 27 },
  { path: "/players/13458", budgetKb: HTML_KB, kb: 294, requests: 23 }, // Zahavi: +1 the song's still (T51)
  { path: "/players/12526", budgetKb: HTML_KB, kb: 300, requests: 22 }, // Sharp
];

// The script and style KB (gzipped) of one page per type on the SAMPLE, checked by
// `e2e/weight.spec.ts` in CI: the measured number plus 10%. A page that gets heavier fails there,
// before the speed check; raise a limit here only with a reason in the task.
export const WEIGHT_KB = {
  home: 189,
  songs: 196,
  titles: 186,
  cabinet: 182,
  song: 192,
  season: 196,
  game: 194,
  opponent: 199,
  player: 193,
  players: 196,
  playersLeaders: 196,
};
