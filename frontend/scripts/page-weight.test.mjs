import { expect, it } from "vitest";
import { PAGES } from "./page-limits.mjs";
import { LINE, OWN_KB, overWeight, weigh, weightLines } from "./page-weight.mjs";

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
const within = { shared: 101, own: { song: 6, game: 11 } };

it("has a speed row for every kind of page that has a weight limit", () => {
  const measured = new Set(PAGES.map((page) => page.type));
  expect(Object.keys(OWN_KB).filter((type) => !measured.has(type))).toEqual([]);
});

it("tells what every page loads from a page's own, the least room first", () => {
  expect(weigh(loaded, within)).toEqual({
    shared: { total: 100, limit: 101, room: 1 },
    rows: [
      { type: "game", total: 111.5, own: 11.5, limit: 112, room: 0.5 },
      { type: "song", total: 105, own: 5, limit: 107, room: 2 },
    ],
  });
});

it("passes a page at its limit, and names each one over it with its number", () => {
  expect(overWeight(weigh(loaded, within))).toEqual([]);
  expect(overWeight(weigh(loaded, { shared: 100, own: { song: 5, game: 11.5 } }))).toEqual([]);
  expect(overWeight(weigh(loaded, { shared: 99, own: { song: 7, game: 11 } }))).toEqual([
    "what every page loads: 100 KB of scripts and styles, limit 99",
    "game: 111.5 KB of scripts and styles, limit 110",
  ]);
});

it("fails a page that has no limit of its own", () => {
  const light = { ...loaded, home: new Map([["next.js", 100 * KB]]) }; // lighter than the shared limit
  expect(overWeight(weigh(light, within))).toEqual(["home: 100 KB of scripts and styles, limit 0"]);
});

it("prints a line for the shared part and for each page, marked for the gate", () => {
  const lines = weightLines(weigh(loaded, within));
  expect(lines).toHaveLength(3);
  expect(lines.every((line) => line.startsWith(LINE))).toBe(true);
  expect(lines[1]).toBe("room   0.5 KB  game           111.5 of 112, its own 11.5");
});
