import { describe, expect, it } from "vitest";
import {
  FIRST_SHOWN,
  isFiltered,
  parseFilters,
  seasonValue,
  songsQuery,
  withFilters,
} from "./filters";

describe("parseFilters", () => {
  it("reads nothing from an empty address", () => {
    const filters = parseFilters({});
    expect(filters).toEqual({
      q: "",
      kind: null,
      sport: null,
      season: null,
      org: null,
      show: FIRST_SHOWN,
      invalid: false,
    });
    expect(isFiltered(filters)).toBe(false);
  });

  it("reads each part, trimmed, and ignores an empty one", () => {
    const filters = parseFilters({
      q: " זוהר ארגוב ",
      kind: "player",
      sport: "basketball",
      season: "2007-08",
      org: "ארגון",
      show: "60",
    });
    expect(filters).toMatchObject({
      q: "זוהר ארגוב",
      kind: "player",
      sport: "basketball",
      season: "2007-08",
      org: "ארגון",
      show: 60,
      invalid: false,
    });
    expect(parseFilters({ q: "", kind: "", season: " " })).toMatchObject({
      q: "",
      kind: null,
      season: null,
    });
  });

  it("makes a repeated or unknown value the empty result, not an error", () => {
    for (const params of [{ kind: ["stands", "player"] }, { kind: "x" }, { sport: "handball" }]) {
      const filters = parseFilters(params);
      expect(filters.invalid, JSON.stringify(params)).toBe(true);
      expect(isFiltered(filters)).toBe(true);
    }
    expect(parseFilters({ kind: ["stands"] }).invalid).toBe(false);
  });

  it("keeps `show` to a number of at least the first page", () => {
    expect(parseFilters({ show: "5" }).show).toBe(FIRST_SHOWN);
    expect(parseFilters({ show: "abc" }).show).toBe(FIRST_SHOWN);
    expect(parseFilters({ show: "-3" }).show).toBe(FIRST_SHOWN);
    expect(parseFilters({ show: "100" }).show).toBe(100);
  });
});

describe("songsQuery", () => {
  it("is empty for nothing, and writes only what is chosen, in a fixed order", () => {
    expect(songsQuery({})).toBe("");
    expect(songsQuery({ kind: null, q: "  ", show: 60 })).toBe("");
    expect(songsQuery({ sport: "football", kind: "stands", season: "unknown" })).toBe(
      "kind=stands&sport=football&season=unknown",
    );
  });

  it("writes `show` only past the first page", () => {
    expect(songsQuery({ kind: "stands", show: FIRST_SHOWN })).toBe("kind=stands");
    expect(songsQuery({ kind: "stands", show: 60 })).toBe("kind=stands&show=60");
  });

  it("round-trips through parseFilters", () => {
    const address = { q: 'ג׳ורג׳ "x"', kind: "studio", org: "מכבי & ארגון", show: 100 } as const;
    const params = Object.fromEntries(new URLSearchParams(songsQuery(address)));
    expect(parseFilters(params)).toMatchObject({
      q: address.q,
      kind: "studio",
      org: address.org,
      show: 100,
    });
  });
});

describe("withFilters and seasonValue", () => {
  it("changes one part and keeps the others", () => {
    const filters = parseFilters({ kind: "stands", q: "a", show: "60" });
    expect(withFilters(filters, { sport: "football", show: 20 })).toMatchObject({
      q: "a",
      kind: "stands",
      sport: "football",
      show: 20,
    });
    expect(withFilters(filters, { kind: null }).kind).toBeNull();
  });

  it("writes a season as its slug, and no season as unknown", () => {
    expect(seasonValue("2007/08")).toBe("2007-08");
    expect(seasonValue("2020")).toBe("2020");
    expect(seasonValue(null)).toBe("unknown");
  });
});
