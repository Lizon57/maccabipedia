import { describe, expect, it } from "vitest";
import { cabinetShelves } from "./layout";

const spans = (counts: number[]) => cabinetShelves(counts).map((shelf) => shelf.span);
const halves = (counts: number[]) => cabinetShelves(counts).map((shelf) => shelf.half);

describe("cabinetShelves", () => {
  it("gives the two biggest shelves a row each", () => {
    expect(spans([26, 25])).toEqual([12, 12]);
    expect(spans([16, 11, 2])).toEqual([12, 12, 12]);
  });

  it("shares the rows of the rest: pairs, a trio, a lone one has the row", () => {
    expect(spans([26, 25, 9, 9, 2, 2])).toEqual([12, 12, 6, 6, 6, 6]); // football
    expect(spans([58, 47, 12, 6, 1, 1, 1])).toEqual([12, 12, 6, 6, 4, 4, 4]); // basketball
    expect(spans([5, 4, 3, 2])).toEqual([12, 12, 6, 6]);
    expect(spans([5, 4, 3])).toEqual([12, 12, 12]);
    expect(spans([5, 4, 3, 2, 1])).toEqual([12, 12, 4, 4, 4]);
  });

  it("puts the small shelves of a phone in pairs and leaves a lone one a row", () => {
    expect(halves([26, 25, 9, 9, 2, 2])).toEqual([false, false, false, false, true, true]);
    expect(halves([58, 47, 12, 6, 1, 1, 1])).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      false,
    ]);
    expect(halves([16, 11, 2])).toEqual([false, false, false]);
  });

  it("never halves the two big shelves, however few cups", () => {
    expect(halves([1, 1])).toEqual([false, false]);
  });

  it("is empty with no shelf", () => {
    expect(cabinetShelves([])).toEqual([]);
  });
});
