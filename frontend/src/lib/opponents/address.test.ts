import { describe, expect, it } from "vitest";
import { filterAddress } from "../filter-panel";
import { opponentsFields, opponentsPath, parseOpponentsAddress } from "./address";

const DEFAULTS = {
  sport: "football",
  q: "",
  season: false,
  kind: null,
  country: null,
  record: null,
  decade: null,
  sort: "games",
  show: 30,
};

describe("parseOpponentsAddress", () => {
  it("reads every parameter, and the address gives them back in a fixed order", () => {
    const params = {
      show: "90",
      sort: "last",
      decade: "1990",
      record: "ahead",
      country: "יוון",
      kind: "international",
      season: "now",
      q: " באזל ",
      sport: "basketball",
    };
    const filters = parseOpponentsAddress(params);
    expect(filters).toEqual({
      sport: "basketball",
      q: "באזל",
      season: true,
      kind: "international",
      country: "יוון",
      record: "ahead",
      decade: 1990,
      sort: "last",
      show: 90,
    });
    const query = new URL(opponentsPath(filters), "http://x").searchParams;
    expect([...query.keys()]).toEqual(Object.keys(params).reverse());
    expect(parseOpponentsAddress(Object.fromEntries(query))).toEqual(filters);
  });

  it("opens the default for an unknown value, and takes the first of a repeated one", () => {
    expect(
      parseOpponentsAddress({
        sport: "handball",
        season: "2",
        kind: "friendly",
        record: "x",
        decade: "1800",
        sort: "x",
        show: "5",
      }),
    ).toEqual(DEFAULTS);
    expect(parseOpponentsAddress({ kind: ["league", "cups"] }).kind).toBe("league");
    expect(opponentsPath(parseOpponentsAddress({}))).toBe("/opponents");
  });
});

describe("filterAddress", () => {
  it("opens at the list once more than the branch is chosen", () => {
    expect(filterAddress("/x", opponentsFields({ sport: "volleyball" }))).toBe(
      "/x?sport=volleyball",
    );
    expect(filterAddress("/x", opponentsFields({ kind: "cups" }))).toBe("/x?kind=cups#results");
  });
});
