import { describe, expect, it } from "vitest";
import { parsePlayersAddress } from "./address";
import { playersModel } from "./model";
import { playerRow } from "./players.fixtures";

describe("playersModel", () => {
  it("builds the open tab only, the list's with its orders, its chips and whether it is filtered", () => {
    const filters = parsePlayersAddress({ tab: "all", decade: "1970" });
    const list = {
      sport: "football" as const,
      players: [playerRow({ decades: [1970] }), playerRow({ decades: [1990] })],
    };
    const { content } = playersModel(filters, { tab: "all", list });
    expect(content).toMatchObject({ tab: "all", filtered: true, list: { found: 1 } });
    if (content.tab !== "all") throw new Error("not the list's tab");
    // the bar keeps the branch's total, whatever is chosen
    expect(content.total).toBe("2 שחקנים");
    expect(content.sorts.map((each) => each.value)).toEqual(["", "name", "newest", "scored"]);
    expect(content.chips).toEqual([
      { key: "decade", label: "שנות ה־70", href: "/players?tab=all" },
    ]);
  });
});
