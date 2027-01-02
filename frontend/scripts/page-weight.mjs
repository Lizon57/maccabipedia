// The script and style KB (gzipped) of a page, on the SAMPLE: its caps, and the arithmetic of
// `e2e/weight.spec.ts`, which measures them (`pnpm dev --sample --then weight`, the gate's first step
// with a browser, CI). In a file of their own: a changed cap runs that step again, not the others.

/** The most a page may ever weigh (D223): 10 KB over the measured of T168, to the nearest 5. Only the
 * owner raises one; 1 KB is about 5 ms on the slow phone. The keys are those of `src/lib/routes.ts`.
 * `everyPage` is what all of them load: Next, React, the header, the shared blocks. */
export const CAP_KB = {
  everyPage: 175,
  home: 180,
  gamesSearch: 200,
  songs: 195,
  tickets: 195,
  posters: 195,
  library: 195,
  libraryItem: 195,
  sportsSeasons: 185,
  opponents: 195,
  venues: 195,
  competitions: 185,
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
};

const round = (kb) => Math.round(kb * 10) / 10;
const sum = (files) => [...files.values()].reduce((total, size) => total + size, 0) / 1024;

/**
 * `loaded`: each page opened, `{page, files}`, with the gzipped bytes of its files. Answers a row for
 * what every page loads (`everyPage`), then one per kind of page, its heaviest, the least room first.
 */
export function weigh(loaded, caps = CAP_KB) {
  const everywhere = [...(loaded[0]?.files ?? [])].filter(([file]) =>
    loaded.every(({ files }) => files.has(file)),
  );
  const heaviest = {};
  for (const { page, files } of loaded) {
    heaviest[page] = Math.max(heaviest[page] ?? 0, sum(files));
  }
  const row = ([type, kb]) => {
    const cap = caps[type] ?? 0; // no row: it fails, however light
    return { type, total: round(kb), cap, room: round(cap - kb) };
  };
  return [
    row(["everyPage", sum(new Map(everywhere))]),
    ...Object.entries(heaviest)
      .map(row)
      .sort((one, other) => one.room - other.room),
  ];
}

/** Starts every line of the table: the gate finds them in the step's log by it. */
export const LINE = "room ";

export const weightLines = (rows) =>
  rows.map(
    ({ type, total, cap, room }) =>
      `${LINE}${room.toFixed(1).padStart(5)} KB  ${type.padEnd(14)} ${total.toFixed(1)} of ${cap}`,
  );

/** What is over its cap, as lines; none passes. */
export const overWeight = (rows) =>
  rows
    .filter(({ total, cap }) => total > cap)
    .map(({ type, total, cap }) => `${type}: ${total} KB of scripts and styles, its cap is ${cap}`);
