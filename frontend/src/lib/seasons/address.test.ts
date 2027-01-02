import { describe, expect, it } from "vitest";
import { decadeOf, parseSeasonsAddress, seasonsQuery } from "./address";

describe("parseSeasonsAddress", () => {
  it("reads the branch, the title and the decade", () => {
    expect(
      parseSeasonsAddress({ sport: "basketball", title: "any", decade: "1990", sort: "old" }),
    ).toEqual({
      sport: "basketball",
      title: "any",
      decade: 1990,
      sort: "old",
    });
  });

  it("opens the default for a missing, unknown or repeated value", () => {
    expect(parseSeasonsAddress({})).toEqual({
      sport: "football",
      title: null,
      decade: null,
      sort: null,
    });
    expect(parseSeasonsAddress({ sport: "handball", decade: "1995" })).toEqual({
      sport: "football",
      title: null,
      decade: null,
      sort: null,
    });
    expect(parseSeasonsAddress({ sport: ["volleyball", "football"], decade: "x" })).toEqual({
      sport: "volleyball",
      title: null,
      decade: null,
      sort: null,
    });
  });
});

describe("seasonsQuery", () => {
  it("leaves the defaults out", () => {
    expect(seasonsQuery({})).toBe("");
    expect(seasonsQuery({ sport: "football", title: null, decade: null })).toBe("");
    expect(seasonsQuery({ sport: "volleyball", title: "any", decade: 1980 })).toBe(
      "sport=volleyball&title=any&decade=1980",
    );
  });
});

describe("decadeOf", () => {
  it("is the ten years a season began in", () => {
    expect([1922, 1959, 1960, 2026].map(decadeOf)).toEqual([1920, 1950, 1960, 2020]);
  });
});
