import { describe, expect, it } from "vitest";
import { resultLinks } from "./result-links";

describe("resultLinks", () => {
  const record = { wins: 3, draws: 0, losses: 1 };

  it("asks the search for the same thing and the result; a count of 0 opens nothing", () => {
    expect(resultLinks(record, { sport: "basketball", venue: "7" })).toEqual({
      wins: "/games?sport=basketball&venue=7&result=win#results",
      draws: null,
      losses: "/games?sport=basketball&venue=7&result=loss#results",
    });
  });

  it("opens nothing for what the search cannot ask for", () => {
    expect(resultLinks(record, null)).toEqual({ wins: null, draws: null, losses: null });
  });
});
