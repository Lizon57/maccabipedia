import { describe, expect, it } from "vitest";
import type { PlayerLeaders } from "../api/types";
import { fullRows, rowsOf } from "../leaders";
import { playerLeadersModel } from "./leaders";

const person = (id: number) => ({ id, name: `שחקן ${id}`, placeholder: false, has_page: true });

const data: PlayerLeaders = {
  sport: "basketball",
  people: [person(1), person(2)],
  lists: [
    {
      stat: "assists",
      kinds: [
        {
          kind: "all",
          count: 9,
          rows: [
            { person_id: 2, value: 50, partial: true },
            { person_id: 1, value: 40, partial: false },
          ],
        },
        { kind: "league", count: 0, rows: [] },
      ],
    },
  ],
};

describe("playerLeadersModel", () => {
  const [card] = playerLeadersModel(data);
  const [all, league] = card?.kinds ?? [];

  it("titles the card and counts each kind's players", () => {
    expect(all?.card.title).toBe("שיאני אסיסטים");
    expect([all?.label, league?.label]).toEqual(["הכול", "ליגה"]);
    expect([all?.card.countText, league?.card.countText]).toEqual([
      "9 שחקנים שונים",
      "0 שחקנים שונים",
    ]);
  });

  it("marks a partial number and asks for the rest only when there is one", () => {
    if (all === undefined || league === undefined) throw new Error("two kinds");
    expect(rowsOf(all.card).map((row) => [row.name, row.value, row.partial])).toEqual([
      ["שחקן 2", 50, true],
      ["שחקן 1", 40, undefined],
    ]);
    expect(all.card.fullList).toBe("/api/sports/basketball/players/leaders/all/assists");
    expect(league.card.fullList).toBeNull();
  });

  it("reads a whole list of the players' answer", () => {
    const full = fullRows({
      people: [person(1)],
      kind: "all",
      stat: "assists",
      count: 1,
      rows: [{ person_id: 1, value: 3, partial: true }],
    });
    expect(full.rows).toEqual([[0, 3, true]]);
  });
});
