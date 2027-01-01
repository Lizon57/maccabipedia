import { describe, expect, it } from "vitest";
import { changed, isFiltered, KINDS, parseFilters, ticketsQuery } from "./filters";

describe("parseFilters", () => {
  it("is football with nothing chosen for an empty query", () => {
    const found = parseFilters({}, KINDS);
    expect(found).toMatchObject({ sport: "football", season: null, opponent: null, show: 20 });
    expect(isFiltered(found)).toBe(false);
  });

  it("reads every part, and ignores a value it does not know", () => {
    const query = { sport: "basketball", q: " חיפה ", opponent: "12", kind: "card", group: "cup" };
    expect(parseFilters(query, KINDS)).toMatchObject({ ...query, q: "חיפה" });
    const junk = { sport: "handball", opponent: "012", kind: "scarf", group: "friendly" };
    expect(parseFilters(junk, KINDS)).toMatchObject({
      sport: "football",
      opponent: null,
      kind: null,
      group: null,
    });
  });

  it("does not count a branch alone as a filter", () => {
    expect(isFiltered(parseFilters({ sport: "volleyball" }, KINDS))).toBe(false);
    expect(isFiltered(parseFilters({ group: "league" }, KINDS))).toBe(true);
  });
});

describe("ticketsQuery and changed", () => {
  it("keeps 'show' only with results, and leaves football out", () => {
    expect(ticketsQuery({ sport: "football", show: 60 })).toBe("");
    expect(ticketsQuery({ sport: "basketball", show: 60 })).toBe("sport=basketball");
    expect(ticketsQuery({ season: "2004-05", show: 60 })).toBe("season=2004-05&show=60");
  });

  it("drops the opponent with a change of branch, and only then", () => {
    const chosen = parseFilters({ opponent: "3", season: "2004-05" }, KINDS);
    expect(changed(chosen, { sport: "basketball" })).toMatchObject({
      opponent: null,
      season: "2004-05",
    });
    expect(changed(chosen, { kind: "card" })).toMatchObject({ opponent: "3", kind: "card" });
    const basketball = parseFilters({ sport: "basketball", show: "60" }, KINDS);
    expect(changed(basketball, { sport: null as never })).toMatchObject({
      sport: "football",
      show: 20,
    });
  });
});
