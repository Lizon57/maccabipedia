import { expect, it } from "vitest";
import { LINE, overWeight, weigh, weightLines } from "./page-weight.mjs";

const KB = 1024;
const page = (name, files) => ({
  page: name,
  files: new Map(Object.entries(files).map(([file, kb]) => [file, kb * KB])),
});
const loaded = [
  page("song", { "next.js": 100, "song.js": 5 }),
  page("game", { "next.js": 100, "game.js": 1 }),
  page("game", { "next.js": 100, "game.js": 9.5, "stats.js": 2 }),
];
const over = (caps) => overWeight(weigh(loaded, caps));

it("weighs what every page loads, then the heaviest of each kind, the least room first", () => {
  expect(weigh(loaded, { everyPage: 101, song: 107, game: 112 })).toEqual([
    { type: "everyPage", total: 100, cap: 101, room: 1 },
    { type: "game", total: 111.5, cap: 112, room: 0.5 },
    { type: "song", total: 105, cap: 107, room: 2 },
  ]);
});

it("passes a page at its cap, and fails one over it or with none", () => {
  expect(over({ everyPage: 100, song: 105, game: 111.5 })).toEqual([]);
  expect(over({ everyPage: 99, song: 107 })).toEqual([
    "everyPage: 100 KB of scripts and styles, its cap is 99",
    "game: 111.5 KB of scripts and styles, its cap is 0",
  ]);
});

it("prints a line for each, marked for the gate", () => {
  const lines = weightLines(weigh(loaded, { everyPage: 101, song: 107, game: 112 }));
  expect(lines.every((line) => line.startsWith(LINE))).toBe(true);
  expect(lines[1]).toBe("room   0.5 KB  game           111.5 of 112");
});
