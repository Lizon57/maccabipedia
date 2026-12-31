import { describe, expect, it } from "vitest";
import { filterAddress } from "../portal/filter-panel";
import { parsePlayersAddress } from "./address";
import { fittingFilters, playersPanel } from "./panel";
import { playerRow } from "./players.fixtures";

const rows = [
  playerRow({ name: "א", position: "defender", decades: [1990] }),
  playerRow({ name: "ב", position: "defender", decades: [1980, 1990] }),
  playerRow({ name: "ג", position: null, decades: [1980] }),
];
const filters = (params: Record<string, string> = {}) =>
  parsePlayersAddress({ tab: "all", ...params });

describe("playersPanel", () => {
  const panel = playersPanel(rows, filters({ decade: "1980", sort: "name" }), 2);
  const [positions, decades] = panel.groups;

  it("has the positions as rows and the decades as tiles, newest first", () => {
    expect(panel.groups.map((group) => group.look)).toEqual(["options", "tiles"]);
    expect(decades?.options.map((option) => option.value)).toEqual(["1990", "1980"]);
  });

  it("counts what each choice would leave with the other filters", () => {
    const counts = Object.fromEntries(
      (positions?.options ?? []).map((option) => [option.value, option.count]),
    );
    expect(counts).toMatchObject({ defender: "1", none: "1", goalkeeper: "0" });
    expect(decades?.options.map((option) => option.count)).toEqual(["2", "2"]);
  });

  it("keeps the addresses as they were, and lets go of the chosen one", () => {
    expect(decades?.options).toMatchObject([
      { href: "/players?tab=all&decade=1990&sort=name#results", current: false },
      { href: "/players?tab=all&sort=name#results", current: true },
    ]);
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

describe("fittingFilters", () => {
  it("drops a position of another sport and a decade nobody played in", () => {
    const asked = filters({ position: "guard", decade: "2050" });
    expect(fittingFilters(asked, rows)).toMatchObject({ position: null, decade: null });
    expect(fittingFilters(filters({ position: "none", decade: "1980" }), rows)).toMatchObject({
      position: "none",
      decade: 1980,
    });
  });
});
