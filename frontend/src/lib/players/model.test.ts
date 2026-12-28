import { describe, expect, it } from "vitest";
import { parsePlayersAddress } from "./address";
import { playersModel } from "./model";
import { playerRow } from "./players.fixtures";

describe("playersModel", () => {
  it("builds the open tab only, the list's with its decades and whether it is filtered", () => {
    const filters = parsePlayersAddress({ tab: "all", decade: "1970" });
    const list = { sport: "football" as const, players: [playerRow({ decades: [1970] })] };
    const { content } = playersModel(filters, { tab: "all", list });
    expect(content).toMatchObject({ tab: "all", filtered: true, list: { found: 1 } });
    expect(content.tab === "all" && content.decades.map((each) => each.value)).toEqual([
      "",
      "1970",
    ]);
  });
});
