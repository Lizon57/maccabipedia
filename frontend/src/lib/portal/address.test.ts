import { describe, expect, it } from "vitest";
import { portalAddress, portalFields } from "./address";
import { filterAddress } from "./filter-panel";
import { parsePortalAddress } from "./filters";

const DEFAULTS = {
  sport: "football",
  q: "",
  season: null,
  place: null,
  kind: null,
  country: null,
  record: null,
  decade: null,
  sort: "games",
  show: 30,
};

describe("parsePortalAddress", () => {
  it("reads every parameter, and the address gives them back in a fixed order", () => {
    const params = {
      show: "90",
      sort: "last",
      decade: "1990",
      record: "ahead",
      country: "יוון",
      kind: "international",
      place: "away",
      season: "now",
      q: " באזל ",
      sport: "basketball",
    };
    const filters = parsePortalAddress(params);
    expect(filters).toEqual({
      sport: "basketball",
      q: "באזל",
      season: "now",
      place: "away",
      kind: "international",
      country: "יוון",
      record: "ahead",
      decade: 1990,
      sort: "last",
      show: 90,
    });
    const query = new URL(portalAddress("/opponents", filters), "http://x").searchParams;
    expect([...query.keys()]).toEqual(Object.keys(params).reverse());
    expect(parsePortalAddress(Object.fromEntries(query))).toEqual(filters);
  });

  it("opens the default for an unknown value, and takes the first of a repeated one", () => {
    expect(
      parsePortalAddress({
        sport: "handball",
        season: "2",
        place: "radius",
        kind: "friendly",
        record: "x",
        decade: "1800",
        sort: "x",
        show: "5",
      }),
    ).toEqual(DEFAULTS);
    expect(parsePortalAddress({ kind: ["league", "cups"] }).kind).toBe("league");
    expect(portalAddress("/opponents", parsePortalAddress({}))).toBe("/opponents");
  });
});

describe("filterAddress", () => {
  it("opens at the list only with more than the branch and the tab chosen", () => {
    expect(filterAddress("/players", { q: "", sport: "basketball", tab: "all" })).toBe(
      "/players?sport=basketball&tab=all",
    );
    expect(filterAddress("/players", { q: "כהן", tab: "all" })).toMatch(/#results$/);
  });

  it("opens at the list once more than the branch is chosen", () => {
    expect(filterAddress("/x", portalFields({ sport: "volleyball" }))).toBe("/x?sport=volleyball");
    expect(filterAddress("/x", portalFields({ kind: "cups" }))).toBe("/x?kind=cups#results");
  });
});
