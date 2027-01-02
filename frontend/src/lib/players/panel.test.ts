import { describe, expect, it } from "vitest";
import { filterAddress } from "../portal/filter-panel";
import { parsePlayersAddress } from "./address";
import { fittingFilters, keptOn, playersChips, playersPanel } from "./panel";
import { playerRow } from "./players.fixtures";
import { pickPlayers } from "./select";

const rows = [
  playerRow({ name: "א", position: "defender", decades: [1990] }),
  playerRow({ name: "ב", position: "defender", decades: [1980, 1990] }),
  playerRow({ name: "ג", position: null, decades: [1980] }),
];
const filters = (params: Record<string, string> = {}) =>
  parsePlayersAddress({ tab: "all", ...params });

describe("playersPanel", () => {
  const panel = playersPanel(rows, filters({ when: "1980", sort: "name" }), 2);
  const [, positions, decades] = panel.groups;

  it("has four filters open, two under the fold, and the decades as tiles, newest first", () => {
    expect(panel.groups.map((group) => group.key)).toEqual(["origin", "position", "when", "title"]);
    expect(panel.more.map((group) => group.key)).toEqual(["games", "has"]);
    expect(decades?.look).toBe("tiles");
    expect(decades?.options.map((option) => option.value)).toEqual(["1990", "1980"]);
  });

  it("counts what each choice would leave with the other filters", () => {
    const counts = Object.fromEntries(
      (positions?.options ?? []).map((option) => [option.value, option.count]),
    );
    expect(counts).toMatchObject({ defender: "1", none: "1", goalkeeper: "0" });
    expect(decades?.options.map((option) => option.count)).toEqual(["2", "2"]);
  });

  it("is cleared to the address with the order alone", () => {
    expect(panel.clearHref).toBe("/players?tab=all&sort=name#results");
    expect(panel.on).toBe(1);
  });

  it("has fields that are the address again", () => {
    const address = { sport: "basketball", position: "guard", show: "100" };
    expect(filterAddress(panel.path, playersPanel(rows, filters(address), 0).fields)).toBe(
      "/players?sport=basketball&tab=all&position=guard&show=100#results",
    );
  });
});

describe("the filters of what a player is and won", () => {
  const plate = { cup: "plate" as const, count: 12 };
  const star = playerRow({
    name: "כוכב",
    origin: "home",
    in_squad: true,
    titles: 12,
    cups: [plate],
    games: 100,
    on_site: ["song"],
  });
  const guest = playerRow({ name: "אורח", origin: "foreign", games: 1 });
  const list = [star, guest];
  const groupsIn = (params: Record<string, string> = {}) => {
    const panel = playersPanel(list, filters(params), 0);
    return Object.fromEntries([...panel.groups, ...panel.more].map((group) => [group.key, group]));
  };
  const counts = (key: string) =>
    groupsIn()[key]?.options.map((option) => [option.value, option.count]);

  it("offers each value with how many it would leave", () => {
    expect(counts("origin")).toEqual([
      ["home", "1"],
      ["foreign", "1"],
      ["naturalized", "0"],
    ]);
    // Nobody won the other cups: they are not offered.
    expect(counts("title")).toEqual([
      ["plate", "1"],
      ["ten", "1"],
      ["none", "1"],
    ]);
    expect(counts("games")).toEqual([
      ["1", "1"],
      ["2-49", "0"],
      ["50-99", "0"],
      ["100", "1"],
    ]);
    expect(counts("has")?.[0]).toEqual(["song", "1"]);
  });

  it("puts the current squad before the decades, short on its tile", () => {
    expect(groupsIn().when?.options[0]).toMatchObject({ value: "now", short: "בסגל", count: "1" });
  });

  it("picks by all of them together", () => {
    const asked = { origin: "home", when: "now", title: "ten", games: "100", has: "song" };
    expect(pickPlayers(list, filters(asked))).toEqual([star]);
    expect(pickPlayers(list, filters({ ...asked, origin: "foreign" }))).toEqual([]);
    expect(playersChips(filters({ title: "none", when: "now" })).map((chip) => chip.label)).toEqual(
      ["בסגל הנוכחי", "בלי תואר"],
    );
  });
});

describe("a chip that stands alone", () => {
  it("says what a number of games counts", () => {
    const chips = playersChips(filters({ games: "100", when: "now" }));
    expect(chips.map((chip) => chip.label)).toEqual(["בסגל הנוכחי", "100 משחקים ומעלה"]);
  });
});

describe("keptOn", () => {
  const branch = [playerRow({ position: "guard", in_squad: false, decades: [1990] })];

  it("drops what the branch does not have", () => {
    const asked = filters({ position: "defender", when: "1990" });
    expect(keptOn(asked, "basketball", branch)).toMatchObject({ position: null, when: 1990 });
  });

  it("drops all when nobody is left, a chosen title counted with the rest", () => {
    const old = [
      playerRow({ origin: "home" }),
      playerRow({ origin: "foreign", cups: [{ cup: "super_cup", count: 1 }] }),
    ];
    const asked = filters({ origin: "home" });
    expect(keptOn(asked, "basketball", old).origin).toBe("home");
    // "other" takes the super cup in; the only one who has it is not a home player.
    expect(keptOn({ ...asked, cup: "other" }, "basketball", old)).toMatchObject({
      origin: null,
      cup: null,
    });
  });
});

describe("a range of numbers", () => {
  it("is marked to read left to right, in the panel and on the chip", () => {
    const panel = playersPanel([playerRow({ games: 3 })], filters({ games: "2-49" }), 1);
    const games = panel.more.find((group) => group.key === "games");
    const marked = "\u20662–49\u2069";
    expect(games?.options[1]?.label).toBe(marked);
    expect(playersChips(filters({ games: "2-49" }))[0]?.label).toBe(`${marked} משחקים`);
    for (const label of games?.options.slice(1).map((option) => option.label) ?? []) {
      expect(label.startsWith("\u2066") && label.endsWith("\u2069")).toBe(true);
    }
  });
});

describe("fittingFilters", () => {
  it("drops a position of another sport and a decade nobody played in", () => {
    const asked = filters({ position: "guard", when: "2050" });
    expect(fittingFilters(asked, rows)).toMatchObject({ position: null, when: null });
    expect(fittingFilters(filters({ position: "none", when: "1980" }), rows)).toMatchObject({
      position: "none",
      when: 1980,
    });
  });
});
