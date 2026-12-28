import { describe, expect, it } from "vitest";
import type { PlayerLeaders } from "../api/types";
import { fullRows, rowsOf } from "../leaders";
import { playerLeadersModel } from "./leaders";

const person = (id: number) => ({ id, name: `שחקן ${id}`, placeholder: false, has_page: true });
const none = (kind: "all" | "league" | "cup" | "international") => ({ kind, count: 0, rows: [] });

const data: PlayerLeaders = {
  sport: "basketball",
  people: [person(1), person(2)],
  lists: [
    {
      stat: "appearances",
      kinds: [
        { kind: "all", count: 1, rows: [{ person_id: 1, value: 60, partial: false }] },
        { kind: "league", count: 1, rows: [{ person_id: 1, value: 60, partial: false }] },
        none("cup"),
        none("international"),
      ],
    },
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
        none("league"),
        none("cup"),
        none("international"),
      ],
    },
  ],
};

describe("playerLeadersModel", () => {
  const model = playerLeadersModel(data);
  const [all, league] = model.kinds;

  it("turns the lists into a tab per kind with players, each with its cards", () => {
    expect(model.kinds.map((kind) => kind.label)).toEqual(["כל הרשמיים", "ליגה"]);
    expect(model.tabs).toBe(true);
    expect(all?.cards.map((card) => [card.title, card.countText])).toEqual([
      ["הופעות", "שחקן אחד"],
      ["אסיסטים", "9 שחקנים"],
    ]);
    // a list nobody is in is named under the cards
    expect(all?.missing).toBeNull();
    expect(league?.cards.map((card) => card.title)).toEqual(["הופעות"]);
    expect(league?.missing).toBe("במסגרת הזו אין נתונים על אסיסטים.");
  });

  it("marks a partial number and asks for the rest only when there is one", () => {
    const [appearances, assists] = all?.cards ?? [];
    if (appearances === undefined || assists === undefined) throw new Error("two cards");
    expect(rowsOf(assists).map((row) => [row.name, row.value, row.partial])).toEqual([
      ["שחקן 2", 50, true],
      ["שחקן 1", 40, undefined],
    ]);
    expect(assists.fullList).toBe("/api/sports/basketball/players/leaders/all/assists");
    expect(appearances.fullList).toBeNull();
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
