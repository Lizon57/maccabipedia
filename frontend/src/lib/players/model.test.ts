import { describe, expect, it } from "vitest";
import { parsePlayersAddress } from "./address";
import { playersModel } from "./model";
import { playerRow } from "./players.fixtures";

describe("playersModel", () => {
  it("builds the open tab only, the list's with its orders, its chips and whether it is filtered", () => {
    const filters = parsePlayersAddress({ tab: "all", when: "1970" });
    const list = {
      sport: "football" as const,
      players: [playerRow({ decades: [1970] }), playerRow({ decades: [1990] })],
    };
    const { content } = playersModel(filters, { tab: "all", list });
    expect(content).toMatchObject({ tab: "all", filtered: true, list: { found: 1 } });
    if (content.tab !== "all") throw new Error("not the list's tab");
    // the bar keeps the branch's total, whatever is chosen
    expect(content.total).toBe("2 שחקנים");
    expect(content.sorts.map((each) => each.value)).toEqual([
      "",
      "name",
      "newest",
      "scored",
      "titles",
    ]);
    expect(content.chips).toEqual([{ key: "when", label: "שנות ה־70", href: "/players?tab=all" }]);
  });

  const guest = (over = {}) => playerRow({ origin: "foreign", position: "defender", ...over });
  const movedFrom = (
    params: Record<string, string>,
    basketball = [guest({ position: "guard" })],
  ) => {
    const list = { sport: "football" as const, players: [guest()] };
    const others = { basketball, volleyball: [playerRow()] };
    return playersModel(parsePlayersAddress(params), { tab: "all", list, others });
  };

  it("keeps on a branch change what leaves someone there; the search and the order go", () => {
    const { branchHrefs } = movedFrom({ tab: "all", origin: "foreign", q: "a", sort: "name" });
    expect(branchHrefs.basketball).toBe("/players?sport=basketball&tab=all&origin=foreign#results");
    // Nobody foreign there: everything is let go of.
    expect(branchHrefs.volleyball).toBe("/players?sport=volleyball&tab=all");
    // A position of another branch goes, the rest stays.
    const moved = movedFrom({ tab: "all", origin: "foreign", position: "defender" });
    expect(moved.branchHrefs.basketball).toBe(
      "/players?sport=basketball&tab=all&origin=foreign#results",
    );
  });

  it("keeps on a tab change what the new tab has", () => {
    const { tabHrefs } = movedFrom({ tab: "all", origin: "foreign", title: "none", q: "a" });
    expect(tabHrefs).toEqual({
      squad: "/players?origin=foreign#results",
      leaders: "/players?tab=leaders&origin=foreign#results",
      all: "/players?tab=all&origin=foreign&title=none#results",
    });
  });

  it("asks the other squads themselves on the squad's tab", () => {
    const squad = {
      sport: "football" as const,
      season: { id: 1, label: "2026/27", slug: "2026-27", start_year: 2026 },
      coach: null,
      players: [],
    };
    const others = { basketball: [{ origin: "home" as const }], volleyball: [] };
    const filters = parsePlayersAddress({ origin: "home" });
    const { branchHrefs } = playersModel(filters, {
      tab: "squad",
      squad,
      today: "2027-01-02",
      others,
    });
    expect(branchHrefs.basketball).toBe("/players?sport=basketball&origin=home#results");
    // empty, as when the squad did not come
    expect(branchHrefs.volleyball).toBe("/players?sport=volleyball");
  });
});
