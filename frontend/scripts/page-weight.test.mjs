import { expect, it } from "vitest";
import { PAGES } from "./page-limits.mjs";
import { CAP_KB, LINE, overWeight, recordText, weigh, weightLines } from "./page-weight.mjs";

const KB = 1024;
const loaded = {
  song: new Map([
    ["next.js", 100 * KB],
    ["song.js", 5 * KB],
  ]),
  game: new Map([
    ["next.js", 100 * KB],
    ["game.js", 9.5 * KB],
    ["stats.js", 2 * KB],
  ]),
};
const record = { everyPage: 100, song: 105.4, game: 109 };
const limits = { jump: 3, caps: { everyPage: 101, song: 107, game: 112 }, allowed: {} };
const over = (before, changed = {}) =>
  overWeight(weigh(loaded, before, { ...limits, ...changed }), { ...limits, ...changed });

it("has a speed row for every kind of page that has a cap", () => {
  const measured = new Set(["everyPage", ...PAGES.map((page) => page.type)]);
  expect(Object.keys(CAP_KB).filter((type) => !measured.has(type))).toEqual([]);
});

it("weighs what every page loads, then each page, the least room first", () => {
  expect(weigh(loaded, record, limits)).toEqual([
    { type: "everyPage", total: 100, cap: 101, room: 1, grew: 0 },
    { type: "game", total: 111.5, cap: 112, room: 0.5, grew: 2.5 },
    { type: "song", total: 105, cap: 107, room: 2, grew: -0.4 },
  ]);
});

it("passes growth under the jump, and names a page that jumped", () => {
  expect(over({ ...record, game: 108.6 })).toEqual([]);
  expect(over({ ...record, game: 108.5 })).toEqual([
    "game: +3.0 KB since the last commit, a jump is 3",
  ]);
});

it("passes a jump the owner allowed, up to the KB they allowed", () => {
  expect(over({ ...record, game: 100 }, { allowed: { game: 111.5 } })).toEqual([]);
  expect(over({ ...record, game: 100 }, { allowed: { game: 111 } })).toHaveLength(1);
});

it("passes a page at its cap and fails one over it, however little it grew", () => {
  expect(over(record, { caps: { everyPage: 100, song: 105, game: 111.5 } })).toEqual([]);
  expect(over(record, { caps: { everyPage: 99, song: 107, game: 111 } })).toEqual([
    "everyPage: 100 KB of scripts and styles, its cap is 99",
    "game: 111.5 KB of scripts and styles, its cap is 111",
  ]);
});

it("asks a new page for a cap, and for no record", () => {
  const { game, ...older } = record;
  expect(over(older)).toEqual([]);
  expect(over(older, { caps: { everyPage: 101, song: 107 } })).toEqual([
    "game: 111.5 KB of scripts and styles, its cap is 0",
  ]);
});

it("prints a line for each, marked for the gate", () => {
  const lines = weightLines(weigh(loaded, { song: 105.4, game: 109 }, limits));
  expect(lines.every((line) => line.startsWith(LINE))).toBe(true);
  expect(lines).toEqual([
    "room   1.0 KB  everyPage      100.0 of 101, new",
    "room   0.5 KB  game           111.5 of 112, +2.5 since the last commit",
    "room   2.0 KB  song           105.0 of 107, -0.4 since the last commit",
  ]);
});

it("writes the record in one order, whatever the room", () => {
  expect(recordText(weigh(loaded, record, limits))).toBe(
    '{\n  "everyPage": 100,\n  "song": 105,\n  "game": 111.5\n}\n',
  );
});
