import { describe, expect, it } from "vitest";
import { collectItems, hasNumber } from "./collect";
import { links } from "./routes";

describe("collectItems: the tiles' numbers from the API's counts", () => {
  it("keeps the kinds that have items and leaves out a kind with none, never a 0", () => {
    expect(collectItems({ poster: 0, ticket: 12, program: 0, scarf: 1, season_card: 0 })).toEqual({
      ticket: { count: 12 },
      scarf: { count: 1 },
    });
  });

  it("gives no tile at all for a page with no items, and no link for any", () => {
    expect(collectItems({ poster: 0, ticket: 0, program: 0, scarf: 0, season_card: 0 })).toEqual(
      {},
    );
    const all = collectItems({ poster: 1, ticket: 2, program: 3, scarf: 4, season_card: 0 });
    expect(Object.values(all).map((item) => item.href)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("keeps four digits as a number (the tile writes the comma)", () => {
    expect(
      collectItems({ poster: 0, ticket: 1488, program: 0, scarf: 0, season_card: 0 }).ticket?.count,
    ).toBe(1488);
  });
});

describe("collectItems: the tickets tile (T183)", () => {
  const none = { poster: 0, ticket: 0, program: 0, scarf: 0, season_card: 0 };

  it("counts the season cards with the tickets, and is there for cards alone", () => {
    expect(collectItems({ ...none, ticket: 36, season_card: 1 }).ticket?.count).toBe(37);
    expect(collectItems({ ...none, season_card: 1 })).toEqual({
      ticket: { count: 1, name: "כרטיסים ומנויים" },
    });
    // with no card counted, the tile keeps its own name
    expect(collectItems({ ...none, ticket: 2 }).ticket?.name).toBeUndefined();
  });

  it("links the tickets and posters tiles to their portals, and no other", () => {
    const counts = { ...none, ticket: 2, poster: 1, scarf: 1 };
    const items = collectItems(counts, { sport: "football", season: "2004-05" });
    expect(items.ticket?.href).toBe(
      links.tickets({ sport: "football", season: "2004-05" }) ?? undefined,
    );
    expect(items.poster?.href).toBe("/posters?season=2004-05#results");
    expect(items.scarf?.href).toBeUndefined();
  });
});

describe("hasNumber: whether a season's section shows", () => {
  it("needs a tile with a number, the songs tile included", () => {
    expect(hasNumber({}, 0)).toBe(false);
    expect(hasNumber({ ticket: { count: 1 } }, 0)).toBe(true);
    expect(hasNumber({}, 2)).toBe(true);
  });
});
