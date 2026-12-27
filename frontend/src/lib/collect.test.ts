import { describe, expect, it } from "vitest";
import { collectItems } from "./collect";

describe("collectItems: the tiles' numbers from the API's counts", () => {
  it("keeps the kinds that have items and leaves out a kind with none, never a 0", () => {
    expect(collectItems({ poster: 0, ticket: 12, program: 0, scarf: 1 })).toEqual({
      ticket: { count: 12 },
      scarf: { count: 1 },
    });
  });

  it("gives no tile at all for a page with no items, and no link for any", () => {
    expect(collectItems({ poster: 0, ticket: 0, program: 0, scarf: 0 })).toEqual({});
    const all = collectItems({ poster: 1, ticket: 2, program: 3, scarf: 4 });
    expect(Object.values(all).map((item) => item.href)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("keeps four digits as a number (the tile writes the comma)", () => {
    expect(collectItems({ poster: 0, ticket: 1488, program: 0, scarf: 0 }).ticket?.count).toBe(
      1488,
    );
  });
});
