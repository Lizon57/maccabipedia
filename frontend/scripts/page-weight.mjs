// The script and style KB (gzipped) of a page, on the SAMPLE: the limits, and the arithmetic of
// `e2e/weight.spec.ts`, which measures them (`pnpm dev --sample --then weight`, the gate's first step
// with a browser, CI). In a file of their own: a changed limit runs that step again, not the others.
//
// A page may weigh SHARED_KB, what every page loads, plus its own part. Raise a limit only by the
// number of the final code, with the reason in the task. A new kind of page has a row here, in the
// spec's `PAGES` and in `page-limits.mjs`.

/** The files that every page loads: Next, React, the header, the shared blocks and styles. */
export const SHARED_KB = 167; // 165.9 measured (T13)

/** What each kind of page may add to them: the measured number plus 5%, 0.5 at least (T155). All
 * set anew in T13: since CSS is grouped by the graph, what was shared is each page's own. */
export const OWN_KB = {
  home: 3.3, // the progress board (T158)
  gamesSearch: 25.9, // the game search (T13)
  songs: 19.9,
  seasons: 13.4,
  opponents: 18, // our own lists in place of the browser's, owner (T145)
  venues: 18.9,
  titles: 8.7,
  cabinet: 21.2,
  song: 14,
  season: 37, // the hovers, 0.7 KB on every page, owner (T156)
  game: 20.9,
  opponent: 30.7,
  player: 22.5,
  players: 25, // the same (T145)
  playersLeaders: 25,
};

const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10;
const sum = (files) => [...files.values()].reduce((total, size) => total + size, 0);

/**
 * `loaded`: per kind of page, its files and their gzipped bytes. Answers the shared part and a row
 * per page, the one with the least room first.
 */
export function weigh(loaded, limits = { shared: SHARED_KB, own: OWN_KB }) {
  const pages = Object.entries(loaded);
  const [first] = pages;
  const everywhere = [...(first?.[1] ?? [])].filter(([file]) =>
    pages.every(([, files]) => files.has(file)),
  );
  const shared = sum(new Map(everywhere));
  const room = (total, limit) => Math.round((limit - total) * 10) / 10;
  const rows = pages.map(([type, files]) => {
    const total = kb(sum(files));
    const own = limits.own[type];
    const limit = own === undefined ? 0 : limits.shared + own; // no row: it fails, however light
    return { type, total, own: kb(sum(files) - shared), limit, room: room(total, limit) };
  });
  return {
    shared: { total: kb(shared), limit: limits.shared, room: room(kb(shared), limits.shared) },
    rows: rows.sort((one, other) => one.room - other.room),
  };
}

/** Starts every line of the table: the gate finds them in the step's log by it. */
export const LINE = "room ";

const line = (name, { total, limit, room }, more = "") =>
  `${LINE}${room.toFixed(1).padStart(5)} KB  ${name.padEnd(14)} ${total.toFixed(1)} of ${limit}${more}`;

export const weightLines = ({ shared, rows }) => [
  line("every page", shared),
  ...rows.map((row) => line(row.type, row, `, its own ${row.own.toFixed(1)}`)),
];

/** What is over its limit, as lines; none passes. */
export const overWeight = ({ shared, rows }) =>
  [{ type: "what every page loads", ...shared }, ...rows]
    .filter(({ room }) => room < 0)
    .map(({ type, total, limit }) => `${type}: ${total} KB of scripts and styles, limit ${limit}`);
