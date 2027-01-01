// The script and style KB (gzipped) of a page, on the SAMPLE: its limits, and the arithmetic of
// `e2e/weight.spec.ts`, which measures them (`pnpm dev --sample --then weight`, the gate's first step
// with a browser, CI). In a file of their own: a changed limit runs that step again, not the others.
//
// Two things fail (T168): a page JUMP_KB heavier than at the last commit, and a page over its cap.
// Less than that passes, and is written to `page-record.json`, which is committed with the task: the
// next task starts from it. A new kind of page has a row here, in the spec's `PAGES` and in
// `page-limits.mjs`; the record gets its number by itself.

/** What one task may not add to a page (the owner, T168). 1 KB is about 5 ms on the slow phone. */
export const JUMP_KB = 3;

/** The most a page may ever weigh: 10 KB over the measured of T168, to the nearest 5. Only the owner
 * raises one. `everyPage` is what all of them load: Next, React, the header, the shared blocks. */
export const CAP_KB = {
  everyPage: 175,
  home: 180,
  gamesSearch: 200,
  songs: 195,
  tickets: 195,
  posters: 195,
  library: 195,
  libraryItem: 195,
  seasons: 185,
  opponents: 195,
  venues: 195,
  titles: 180,
  cabinet: 190,
  song: 190,
  season: 215,
  game: 195,
  opponent: 205,
  venue: 200,
  competition: 200,
  player: 195,
  coach: 200,
  players: 200,
  playersLeaders: 200,
};

/** A jump the owner said yes to: the KB the page may reach at once, with the task. Of no effect once
 * the record is there, so an old row may go at any time. */
export const ALLOWED_KB = {
  // T148: a new kind of page made Next group the styles of the others anew.
  seasons: 181,
  opponents: 188,
  titles: 177,
  song: 184,
  player: 188,
  players: 198,
  playersLeaders: 198,
  // T54: the songs' poster tile shares its styles with the three portals.
  songs: 192,
  // T183: the tickets portal, a new kind of page, made Next group the styles of the others anew.
  gamesSearch: 197,
  season: 203,
};

const LIMITS = { jump: JUMP_KB, caps: CAP_KB, allowed: ALLOWED_KB };
const round = (kb) => Math.round(kb * 10) / 10;
const sum = (files) => [...files.values()].reduce((total, size) => total + size, 0) / 1024;

/**
 * `loaded`: per kind of page, its files and their gzipped bytes. `record`: the KB of each at the last
 * commit. Answers a row for what every page loads (`everyPage`), then one per page, the least room
 * first. `grew` is null for a page with no record yet.
 */
export function weigh(loaded, record, { caps } = LIMITS) {
  const pages = Object.entries(loaded);
  const everywhere = [...(pages[0]?.[1] ?? [])].filter(([file]) =>
    pages.every(([, files]) => files.has(file)),
  );
  const row = (type, kb) => {
    const total = round(kb);
    const cap = caps[type] ?? 0; // no row: it fails, however light
    const grew = record[type] === undefined ? null : round(total - record[type]);
    return { type, total, cap, room: round(cap - total), grew };
  };
  const rows = pages.map(([type, files]) => row(type, sum(files)));
  return [
    row("everyPage", sum(new Map(everywhere))),
    ...rows.sort((one, other) => one.room - other.room),
  ];
}

/** Starts every line of the table: the gate finds them in the step's log by it. */
export const LINE = "room ";

const signed = (kb) => `${kb < 0 ? "" : "+"}${kb.toFixed(1)}`;

export const weightLines = (rows) =>
  rows.map(
    ({ type, total, cap, room, grew }) =>
      `${LINE}${room.toFixed(1).padStart(5)} KB  ${type.padEnd(14)} ${total.toFixed(1)} of ${cap}, ${
        grew === null ? "new" : `${signed(grew)} since the last commit`
      }`,
  );

/** What is over its cap or jumped, as lines; none passes. */
export const overWeight = (rows, { jump, allowed } = LIMITS) =>
  rows.flatMap(({ type, total, cap, grew }) => {
    const lines = [];
    if (total > cap) lines.push(`${type}: ${total} KB of scripts and styles, its cap is ${cap}`);
    if (grew !== null && grew >= jump && total > (allowed[type] ?? 0)) {
      lines.push(`${type}: ${signed(grew)} KB since the last commit, a jump is ${jump}`);
    }
    return lines;
  });

/** The text of `page-record.json`, in the order of the caps. */
export function recordText(rows) {
  const totals = Object.fromEntries(rows.map(({ type, total }) => [type, total]));
  const ordered = Object.keys(CAP_KB).filter((type) => type in totals);
  return `${JSON.stringify(Object.fromEntries(ordered.map((type) => [type, totals[type]])), null, 2)}\n`;
}
