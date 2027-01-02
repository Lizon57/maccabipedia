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
        origin: "foreign",
        position: "guard",
        when: "1990",
        title: "ten",
        games: "2-49",
        has: "coach",
        sort: "name",
        show: "100",
      }),
    ).toEqual({
      sport: "basketball",
      tab: "all",
      q: "כהן",
      origin: "foreign",
      position: "guard",
      when: 1990,
      title: "ten",
      games: "2-49",
      has: "coach",
      cup: null,
      per: "total",
      sort: "name",
      squadSort: "position",
      show: 100,
    });
  });

  it("ignores an unknown value and reads a repeated one as its first", () => {
    expect(
      parsePlayersAddress({ tab: "all", position: "coach", when: "1995", sort: "height" }),
    ).toEqual(parsePlayersAddress({ tab: "all" }));
    expect(parsePlayersAddress({ tab: "all", q: ["א", "ב"] }).q).toBe("א");
  });

  it("reads on each tab only what it has, and never shows fewer than a page", () => {
    const asked = { q: "כהן", title: "none", when: "now", per: "game", cup: "other" };
    expect(parsePlayersAddress({ ...asked, tab: "leaders", sort: "name" })).toMatchObject({
      q: "",
      title: null,
      when: "now",
      per: "game",
      cup: "other",
      sort: "games",
    });
    expect(parsePlayersAddress({ ...asked, sort: "games" })).toMatchObject({
      when: null,
      per: "total",
      squadSort: "games",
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
    expect(playersQuery({ tab: "all", position: "none", when: 1970, show: 100 })).toBe(
      "tab=all&position=none&when=1970&show=100",
    );
  });

  it("keeps only what the tab has", () => {
    const address = { q: "כהן", origin: "home", when: "now", per: "game", sort: "name" } as const;
    expect(playersQuery({ ...address, tab: "leaders" })).toBe(
      "tab=leaders&origin=home&when=now&per=game",
    );
    expect(playersQuery({ ...address, squadSort: "games" })).toBe("origin=home&sort=games");
  });

  it("opens at the results only when more than a tab is chosen", () => {
    expect(opensAtResults({ sport: "volleyball", tab: "all" })).toBe(false);
    expect(opensAtResults({ tab: "all", sort: "name" })).toBe(true);
    expect(isListFiltered(parsePlayersAddress({ tab: "all", sort: "name" }))).toBe(false);
  });
});
