import { describe, expect, it } from "vitest";
import type { PlayerLeaders, PlayerTitles } from "../api/types";
import { fullRows, rowsOf } from "../leaders";
import { type LeaderFilters, NO_LEADER_FILTERS } from "../player-filters";
import { leadersTabModel, playerLeadersModel } from "./leaders";

const person = (id: number) => ({ id, name: `שחקן ${id}`, placeholder: false, has_page: true });
const none = (kind: "all" | "league" | "cup" | "international") => ({
  kind,
  count: 0,
  recorded: false,
  least: null,
  rows: [],
});
const kept = { recorded: true, least: null };

const data: PlayerLeaders = {
  sport: "basketball",
  decades: [2020, 1990],
  people: [person(1), person(2)],
  lists: [
    {
      stat: "appearances",
      kinds: [
        { ...kept, kind: "all", count: 1, rows: [{ person_id: 1, value: 60, partial: false }] },
        { ...kept, kind: "league", count: 1, rows: [{ person_id: 1, value: 60, partial: false }] },
        none("cup"),
        none("international"),
      ],
    },
    {
      stat: "assists",
      kinds: [
        {
          ...kept,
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
    expect(model.kinds.map((kind) => kind.label)).toEqual(["רשמיים", "ליגה"]);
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

  it("keeps the tabs and the cards the filters empty, each saying so", () => {
    const emptied: PlayerLeaders = {
      ...data,
      lists: data.lists.map((list) => ({
        ...list,
        kinds: list.kinds.map((kind) => ({ ...kind, count: 0, rows: [] })),
      })),
    };
    const nobody = playerLeadersModel(emptied, { ...NO_LEADER_FILTERS, origin: "foreign" });
    expect(nobody.kinds.map((kind) => kind.label)).toEqual(["רשמיים", "ליגה"]);
    expect(nobody.kinds[0]?.cards.map((card) => [card.countText, card.rows, card.empty])).toEqual([
      ["", [], "לא נמצאו שחקנים"],
      ["", [], "לא נמצאו שחקנים"],
    ]);
  });

  it("puts the filters in a card's id and in the address of its whole list", () => {
    const filters = { ...NO_LEADER_FILTERS, origin: "home" as const, per: "game" as const };
    const averages: PlayerLeaders = {
      ...data,
      lists: data.lists.map((list) => ({
        ...list,
        kinds: list.kinds.map((kind) => ({ ...kind, least: kind.recorded ? 50 : null })),
      })),
    };
    const [first] = playerLeadersModel(averages, filters).kinds;
    const card = first?.cards[1];
    expect(card?.fullList).toBe(
      "/api/sports/basketball/players/leaders/all/assists?origin=home&per=game",
    );
    expect(card?.id).not.toBe(all?.cards[1]?.id);
    expect([card?.decimals, first?.least]).toEqual([1, "לפחות 50 משחקים"]);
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

describe("leadersTabModel", () => {
  const titles: PlayerTitles = {
    sport: "basketball",
    count: 0,
    cups: ["plate", "super_cup"],
    decades: [2020, 1990],
    players: [],
  };
  const tab = (filters: Partial<LeaderFilters>) =>
    leadersTabModel({ ...NO_LEADER_FILTERS, ...filters }, data, titles);

  it("offers who, and under the bar the sport's titles", () => {
    const model = tab({ origin: "home" });
    expect(model.drops.map((drop) => drop.label)).toEqual(["שחקן בית או זר", "עמדה", "מתי"]);
    const [cup] = model.titled?.drops ?? [];
    // basketball has no international title here; the super cup is one of "other"
    expect(cup?.choices.map((choice) => choice.value)).toEqual(["plate", "other"]);
    expect(model.clearHref).toBe("/players?sport=basketball&tab=leaders");
  });

  it("says the numbers are of all years only under a decade", () => {
    expect(tab({ when: 1990 }).note).toBe("המספרים הם מכל השנים במכבי");
    expect(tab({ when: "now" }).note).toBeNull();
    expect(tab({}).note).toBeNull();
    expect(tab({}).clearHref).toBeNull();
  });
});
