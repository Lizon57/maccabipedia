import { describe, expect, it } from "vitest";
import {
  isListFiltered,
  opensAtResults,
  parsePlayersAddress,
  playersQuery,
  SHOWN_STEP,
} from "./address";

describe("parsePlayersAddress", () => {
  it("opens football's squad for no query and for an unknown sport or tab", () => {
    for (const params of [{}, { sport: "handball", tab: "coaches" }]) {
      expect(parsePlayersAddress(params)).toMatchObject({
        sport: "football",
        tab: "squad",
      });
    }
  });

  it("reads the list's filters", () => {
    expect(
      parsePlayersAddress({
        sport: "basketball",
        tab: "all",
        q: " כהן ",
        position: "guard",
        decade: "1990",
        sort: "name",
        show: "100",
      }),
    ).toEqual({
      sport: "basketball",
      tab: "all",
      q: "כהן",
      position: "guard",
      decade: 1990,
      sort: "name",
      show: 100,
    });
  });

  it("ignores an unknown value and reads a repeated one as its first", () => {
    expect(
      parsePlayersAddress({ tab: "all", position: "coach", decade: "1995", sort: "height" }),
    ).toEqual(parsePlayersAddress({ tab: "all" }));
    expect(parsePlayersAddress({ tab: "all", q: ["א", "ב"] }).q).toBe("א");
  });

  it("reads no filter on the other tabs, and never shows fewer than a page", () => {
    expect(parsePlayersAddress({ tab: "leaders", q: "כהן", sort: "x" })).toMatchObject({
      q: "",
      sort: "games",
    });
    expect(parsePlayersAddress({ tab: "all", show: "3" }).show).toBe(SHOWN_STEP);
  });
});

describe("playersQuery", () => {
  it("leaves out the defaults", () => {
    expect(playersQuery({ sport: "football", tab: "squad", q: "", sort: "games", show: 50 })).toBe(
      "",
    );
    expect(playersQuery({ sport: "basketball", tab: "leaders" })).toBe(
      "sport=basketball&tab=leaders",
    );
    expect(playersQuery({ tab: "all", position: "none", decade: 1970, show: 100 })).toBe(
      "tab=all&position=none&decade=1970&show=100",
    );
  });

  it("keeps a filter only on the list's tab", () => {
    expect(playersQuery({ tab: "leaders", q: "כהן", sort: "name" })).toBe("tab=leaders");
  });

  it("opens at the results only when more than a tab is chosen", () => {
    expect(opensAtResults({ sport: "volleyball", tab: "all" })).toBe(false);
    expect(opensAtResults({ tab: "all", sort: "name" })).toBe(true);
    expect(isListFiltered(parsePlayersAddress({ tab: "all", sort: "name" }))).toBe(false);
  });
});
