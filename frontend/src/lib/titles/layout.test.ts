import { describe, expect, it } from "vitest";
import { shelfSpans } from "./layout";

describe("shelfSpans", () => {
  it("gives the two biggest shelves a row each", () => {
    expect(shelfSpans(1)).toEqual([12]);
    expect(shelfSpans(2)).toEqual([12, 12]);
  });

  it("shares the rows of the rest: pairs, a trio, a lone one has the row", () => {
    expect(shelfSpans(3)).toEqual([12, 12, 12]); // volleyball
    expect(shelfSpans(4)).toEqual([12, 12, 6, 6]);
    expect(shelfSpans(5)).toEqual([12, 12, 4, 4, 4]);
    expect(shelfSpans(6)).toEqual([12, 12, 6, 6, 6, 6]); // football
    expect(shelfSpans(7)).toEqual([12, 12, 6, 6, 4, 4, 4]); // basketball
  });

  it("is empty with no shelf", () => {
    expect(shelfSpans(0)).toEqual([]);
  });
});
