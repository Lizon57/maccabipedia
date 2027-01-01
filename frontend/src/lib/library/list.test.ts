import { describe, expect, it } from "vitest";
import { coverOf, row } from "./library.fixtures";
import { libraryModel, parseLibrarySport } from "./list";

const rows = [
  row({ id: 1, year: 2023 }),
  row({ id: 2, wiki_page_id: 102, shelf: "season", writers: null, year: null }),
  row({ id: 3, sport: "basketball", kind: "film", shelf: "club", year: 1956 }),
];

describe("libraryModel", () => {
  it("draws the chosen branch's shelves, counts both and leaves an empty shelf out", () => {
    const model = libraryModel(rows, "football", coverOf);
    expect(model.counts).toEqual({ football: 2, basketball: 1 });
    expect(model.shelves.map((shelf) => [shelf.title, shelf.tiles.map((t) => t.id)])).toEqual([
      ["ביוגרפיות", [1]],
      ["סקירות עונה", [2]],
    ]);
  });

  it("says the numbers and years of both branches on the banner", () => {
    expect(libraryModel(rows, "basketball", coverOf).slides[0]?.text).toBe(
      "3 ספרים וסרטים על המועדון, על השחקנים ועל העונות הגדולות, מ־1956 עד 2023.",
    );
  });

  it("gives a tile no line for an unknown writer or year, and no picture it does not hold", () => {
    const [, season] = libraryModel(rows, "football", coverOf).shelves;
    expect(season?.tiles[0]).toMatchObject({ line: [], side: { foot: null }, cover: null });
    expect(libraryModel(rows, "football", coverOf).shelves[0]?.tiles[0]?.cover).toEqual({
      src: "cover.jpg",
      position: "50% 20%",
    });
  });

  it("reads any other branch as football", () => {
    expect([undefined, "basketball", "volleyball", "x"].map(parseLibrarySport)).toEqual([
      "football",
      "basketball",
      "football",
      "football",
    ]);
  });
});
