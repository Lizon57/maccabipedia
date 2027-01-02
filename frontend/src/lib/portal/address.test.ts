import { describe, expect, it } from "vitest";
import { portalAddress, portalFields } from "./address";
import { filterAddress } from "./filter-panel";
import { parsePortalAddress } from "./filters";

const DEFAULTS = {
  sport: "football",
  q: "",
  when: null,
  kind: null,
  record: null,
  country: null,
  place: null,
  times: null,
  big: null,
  sort: "games",
  show: 30,
};

describe("parsePortalAddress", () => {
  it("reads every parameter, and the address gives them back in a fixed order", () => {
    const params = {
      show: "90",
      sort: "last",
      big: "final",
      times: "once",
      place: "away",
      country: "יוון",
      record: "ahead",
      kind: "international",
      when: "1990",
      q: " באזל ",
      sport: "basketball",
    };
    const filters = parsePortalAddress(params);
    expect(filters).toEqual({
      sport: "basketball",
      q: "באזל",
      when: 1990,
      kind: "international",
      record: "ahead",
      country: "יוון",
      place: "away",
      times: "once",
      big: "final",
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
        when: "2",
        place: "radius",
        kind: "friendly",
        record: "x",
        times: "3",
        big: "derby",
        sort: "x",
        show: "5",
      }),
    ).toEqual(DEFAULTS);
    expect(parsePortalAddress({ kind: ["league", "cups"] }).kind).toBe("league");
    expect(parsePortalAddress({ when: "now" }).when).toBe("now");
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
