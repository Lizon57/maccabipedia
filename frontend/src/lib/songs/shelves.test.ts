import { describe, expect, it } from "vitest";
import type { SongRow } from "@/lib/api/types";
import { buildShelves, newestFullSeason, picturesFirst, SHELF_SIZE } from "./shelves";
import { row } from "./songs.fixtures";

const WITH = new Set<number>();
const hasPicture = (song: SongRow) => WITH.has(song.id);

/** `count` songs of one kind and season, ids from `from`. */
const many = (count: number, from: number, fields: Parameters<typeof row>[0]) =>
  Array.from({ length: count }, (_, at) => row({ id: from + at, ...fields }));

describe("newestFullSeason", () => {
  it("is the newest season with at least five songs, found from the data", () => {
    const rows = [
      ...many(4, 100, { season: "2026/27" }),
      ...many(5, 200, { season: "2025/26" }),
      ...many(9, 300, { season: "2020/21" }),
      row({ id: 400 }),
    ];
    expect(newestFullSeason(rows)).toBe("2025/26");
    expect(newestFullSeason(rows.slice(0, 4))).toBeNull();
  });
});

describe("picturesFirst", () => {
  it("puts the songs with a picture first and keeps each part's order", () => {
    WITH.clear();
    WITH.add(3).add(5);
    const rows = [1, 2, 3, 4, 5].map((id) => row({ id }));
    expect(picturesFirst(rows, hasPicture).map((song) => song.id)).toEqual([3, 5, 1, 2, 4]);
  });
});

describe("buildShelves", () => {
  const rows = [
    ...many(6, 100, { season: "2026/27", kind: "stands" }),
    ...many(20, 200, { season: "2025/26", kind: "stands" }),
    ...many(3, 300, { season: "2025/26", kind: "player" }),
    ...many(2, 310, { season: "2024/25", kind: "player" }),
    ...many(2, 400, {
      season: "2024/25",
      kind: "championship",
      premiere_game: { opponent: "הפועל", score: null, result: null },
    }),
    ...many(1, 500, { season: null, kind: "studio" }),
  ];

  it("shows the shelves in order, each up to ten songs, the premieres too", () => {
    WITH.clear();
    const shelves = buildShelves(rows, hasPicture);
    expect(shelves.map((shelf) => shelf.key)).toEqual([
      "new",
      "stands",
      "player",
      "championship",
      "studio",
      "premiere",
    ]);
    for (const shelf of shelves) expect(shelf.songs.length).toBeLessThanOrEqual(SHELF_SIZE);
    expect(shelves.at(-1)?.songs.map((song) => song.id)).toEqual([400, 401]);
    expect(shelves.at(-1)?.all).toBeNull();
  });

  it("opens each shelf's whole list, and does not show the first shelf's songs again", () => {
    WITH.clear();
    const [first, stands] = buildShelves(rows, hasPicture);
    expect(first?.all).toEqual({ count: 6, address: { season: "2026-27" } });
    expect(stands?.all).toEqual({ count: 26, address: { kind: "stands" } });
    const shown = new Set(first?.songs.map((song) => song.id));
    for (const song of stands?.songs ?? []) expect(shown.has(song.id)).toBe(false);
    // the kind's link still counts the first shelf's six
    expect(stands?.songs.map((song) => song.id)).toEqual(
      Array.from({ length: 10 }, (_, at) => 200 + at),
    );
  });

  it("shows the player songs one per season first, for variety", () => {
    WITH.clear();
    for (const id of [301, 311, 310]) WITH.add(id);
    const player = buildShelves(rows, hasPicture).find((shelf) => shelf.key === "player");
    // pictures first (301, 310, 311), then one per season of those (301 of 2025/26, 310 of
    // 2024/25), then the rest in order
    expect(player?.songs.map((song) => song.id)).toEqual([301, 310, 311, 300, 302]);
  });

  it("leaves out a shelf with no songs", () => {
    WITH.clear();
    const shelves = buildShelves([row({ kind: "stands" })], hasPicture);
    expect(shelves.map((shelf) => shelf.key)).toEqual(["stands"]);
  });
});
