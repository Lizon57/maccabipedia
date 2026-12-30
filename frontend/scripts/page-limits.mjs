// The pages of the speed check (`pnpm dev --then speed`, T76) and their limits. Per page type the
// heaviest page of the committed data (picked by the size of its HTML, so the list does not grow with
// the wiki); the IDs are written by hand. `kb` and `requests` are limits of the FIRST visit (KB
// over the wire and requests, of our own host only, prefetches apart: the pictures come from another
// one and are only printed, T53): the measured number plus 10%, a null is not checked.
// All are at pixel ratio 3 since 2026-12-28 (T125). One of the requests is the tab icon (T70).
// `type` is the page's name in `WEIGHT_KB`: a new kind of page has a row in both.
// `budgetKb` is the HTML limit (gzipped): a page over it fails (T57), it is `HTML_KB` for season,
// opponent and player pages.
// A changed export can move the heaviest page: pick again then, and set the limits from the new
// numbers plus 10%.

// The most the HTML of a season, opponent or player page may be, gzipped (owner, T79; one limit
// for the three since T57). `season-size.mjs` (T84) checks every season page against it; a speed
// row below fails above it.
export const HTML_KB = 40;

// For every page (T125). A visit whose layout shifts more than this fails.
export const SHIFT_LIMIT = 0.05;
// A first visit whose largest paint is later than this is measured again, and fails when that one
// is late too.
export const LCP_LIMIT_MS = 4000;

export const PAGES = [
  { type: "home", path: "/", kb: 249, requests: 19 },
  { type: "songs", path: "/songs", kb: 279, requests: 23 },
  {
    type: "seasons",
    path: "/seasons?sport=basketball&title=any",
    budgetKb: HTML_KB,
    kb: 280,
    requests: 22,
  },
  { type: "opponents", path: "/opponents", budgetKb: HTML_KB, kb: 282, requests: 24 },
  { type: "venues", path: "/venues", budgetKb: HTML_KB, kb: 284, requests: 24 },
  { type: "titles", path: "/titles", budgetKb: HTML_KB, kb: 261, requests: 21 },
  { type: "cabinet", path: "/basketball/titles", budgetKb: HTML_KB, kb: 264, requests: 21 }, // the heaviest cabinet: 58 championships
  { type: "song", path: "/songs/3849", kb: 272, requests: 22 }, // the CD cover
  { type: "season", path: "/football/seasons/2025-26", budgetKb: HTML_KB, kb: 307, requests: 23 },
  { type: "game", path: "/football/games/12217", kb: 282, requests: 23 },
  { type: "opponent", path: "/football/opponents/595", budgetKb: HTML_KB, kb: 302, requests: 23 },
  { type: "season", path: "/basketball/seasons/2011-12", budgetKb: HTML_KB, kb: 310, requests: 23 },
  { type: "game", path: "/basketball/games/8739", kb: 281, requests: 23 },
  { type: "opponent", path: "/basketball/opponents/533", budgetKb: HTML_KB, kb: 306, requests: 23 },
  { type: "season", path: "/volleyball/seasons/2022-23", budgetKb: HTML_KB, kb: 300, requests: 23 },
  { type: "game", path: "/volleyball/games/5404", kb: 276, requests: 23 },
  { type: "opponent", path: "/volleyball/opponents/632", budgetKb: HTML_KB, kb: 300, requests: 23 },
  { type: "playersSquad", path: "/players", budgetKb: HTML_KB, kb: 277, requests: 23 }, // the squad
  {
    type: "playersLeaders",
    path: "/players?tab=leaders",
    budgetKb: HTML_KB,
    kb: 282,
    requests: 23,
  },
  { type: "players", path: "/players?tab=all", budgetKb: HTML_KB, kb: 280, requests: 23 },
  { type: "player", path: "/players/13458", budgetKb: HTML_KB, kb: 290, requests: 24 }, // Zahavi: the song's still (T51)
  { type: "player", path: "/players/12526", budgetKb: HTML_KB, kb: 294, requests: 24 }, // Sharp
];

// The script and style KB (gzipped) of one page per type on the SAMPLE, checked by
// `e2e/weight.spec.ts` in CI: the measured number plus 10%. A page that gets heavier fails there,
// before the speed check; raise a limit here only with a reason in the task.
export const WEIGHT_KB = {
  home: 189,
  songs: 196,
  seasons: 202,
  opponents: 202,
  venues: 203,
  titles: 186,
  cabinet: 182,
  song: 192,
  season: 205, // 200.2: the squad's and leaders' lists are drawn from small data, 2.6 KB less HTML (T150)
  game: 194,
  opponent: 201, // 199.1: the phone menu opens whole, some 0.6 KB on every page (T154)
  player: 193,
  players: 196,
  playersLeaders: 196,
};
