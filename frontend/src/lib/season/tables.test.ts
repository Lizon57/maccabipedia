import { describe, expect, it } from "vitest";
import type { SeasonTable, TableGroup, TableRow } from "../api/types";
import { seasonWith } from "./squad.fixtures";
import { tablesModel, windowGroups } from "./tables";

function row(place: number, over: Partial<TableRow> = {}): TableRow {
  return {
    place,
    name: `קבוצה ${place}`,
    opponent_id: null,
    maccabi: false,
    played: 10,
    won: 5,
    drawn: 2,
    lost: 3,
    scored: 10,
    conceded: 8,
    sets_won: null,
    sets_lost: null,
    difference: 2,
    points: 17,
    ...over,
  };
}

function table(over: Partial<SeasonTable> = {}): SeasonTable {
  return {
    competition: { id: 1, name: "ליגת העל", kind: "league", official: true },
    stage: null,
    place: 1,
    total: 14,
    finished: true,
    columns: ["played", "won", "drawn", "lost", "scored", "difference", "points"],
    rows: [row(1, { maccabi: true, name: "מכבי תל אביב" }), row(2)],
    groups: [],
    window: { start: 0, stop: 2 },
    notes: [],
    ...over,
  };
}

function model(
  tables: SeasonTable[],
  sport: "football" | "basketball" | "volleyball" = "football",
) {
  const data = { ...seasonWith(sport, {}), tables };
  return tablesModel(data);
}

const group = (row: number, kind: TableGroup["kind"], name: string | null = null): TableGroup => ({
  row,
  kind,
  name,
});

describe("tablesModel", () => {
  it("is null for a season with no table", () => {
    expect(model([])).toBeNull();
  });

  it("has no tabs for one table, and the league strip says so", () => {
    const m = model([table()]);
    expect(m?.tabs).toBe(false);
    expect(m?.tables[0]?.strip).toBe("טבלת הליגה");
    expect(m?.tables[0]?.pill).toBe("מקום 1 מתוך 14");
  });

  it("names a lone table that is not the league after its competition and stage", () => {
    const euro = table({
      competition: { id: 2, name: "הליגה האירופית", kind: "international", official: true },
      stage: "בית ד'",
    });
    expect(model([euro])?.tables[0]?.strip).toBe("הליגה האירופית, בית ד'");
    const plain = table({ competition: euro.competition });
    expect(model([plain])?.tables[0]?.strip).toBe("הליגה האירופית, העונה הסדירה");
  });

  it("gives a plain table that is no European one the league's words, not the regular season's", () => {
    const emergency = table({
      competition: { id: 3, name: "ליגת החירום", kind: "other", official: true },
    });
    expect(model([emergency])?.tables[0]?.strip).toBe("טבלת הליגה");
  });

  it("reads each table as its competition and stage, each once", () => {
    const cup = { id: 2, name: "גביע אירופה", kind: "international", official: true } as const;
    const m = model([
      table(),
      table({ competition: cup, stage: "טופ 16" }),
      table({ competition: cup, stage: "בית הגמר" }),
    ]);
    expect(m?.tables.map((t) => t.caption)).toEqual([
      "ליגת העל",
      "גביע אירופה, טופ 16",
      "גביע אירופה, בית הגמר",
    ]);
    const lone = model([table({ competition: cup })]);
    expect(lone?.tables[0]?.caption).toBe("גביע אירופה");
  });

  it("names the second table of a competition by its stage alone", () => {
    const cup = { id: 2, name: "גביע אירופה", kind: "international", official: true } as const;
    const m = model([
      table(),
      table({ competition: cup, stage: "שלב הבתים" }),
      table({ competition: cup, stage: "בית הגמר" }),
    ]);
    expect(m?.tabs).toBe(true);
    expect(m?.tables.map((t) => t.tabLabel)).toEqual(["ליגת העל", "גביע אירופה", "בית הגמר"]);
    expect(m?.tables.map((t) => t.panelId)).toEqual(["tables-1", "tables-2", "tables-3"]);
    // With tabs the strip is the stage only: the competition is the tab
    expect(m?.tables[1]?.strip).toBe("שלב הבתים");
  });

  it("says no total for the table that holds the last rows only", () => {
    expect(model([table({ place: 29, total: null })])?.tables[0]?.pill).toBe("מקום 29");
  });

  it("writes the cells: ratio, signed difference, thousands, unknown as null", () => {
    const m = model([
      table({
        rows: [
          row(1, {
            maccabi: true,
            scored: 2333,
            conceded: 2110,
            difference: -7,
            points: null,
            drawn: 0,
          }),
        ],
      }),
    ]);
    const texts = m?.tables[0]?.groups[0]?.rows[0]?.[3];
    expect(texts).toEqual(["10", "5", "0", "3", "2,333:2,110", "\u22127", null]);
    // Four digits a side: in basketball and volleyball the colon has a space that never breaks
    const long = [row(1, { maccabi: true, scored: 1586, conceded: 1728 })];
    for (const [sport, text] of [
      ["basketball", "1,586\u00a0:\u00a01,728"],
      ["volleyball", "1,586\u00a0:\u00a01,728"],
      ["football", "1,586:1,728"],
    ] as const) {
      const cells = model([table({ rows: long })], sport)?.tables[0]?.groups[0]?.rows[0]?.[3];
      expect(cells?.[4]).toBe(text);
    }
    const plus = model([table({ rows: [row(1, { difference: 50 }), row(2, { difference: 0 })] })]);
    const rows = plus?.tables[0]?.groups[0]?.rows ?? [];
    expect(rows.map((r) => r[3][5])).toEqual(["+50", "0"]);
  });

  it("drops no column but marks the ratio one for the phone", () => {
    const columns = model([table()])?.tables[0]?.columns ?? [];
    expect(columns.map((c) => [c.key, c.phoneHidden])).toContainEqual(["scored", true]);
    expect(columns.filter((c) => c.phoneHidden)).toHaveLength(1);
    expect(columns.find((c) => c.key === "scored")?.full).toBe("שערים");
  });

  it("uses the sport's words for goals, baskets and small points", () => {
    const words = (sport: "football" | "basketball" | "volleyball") =>
      model([table()], sport)?.tables[0]?.columns.find((c) => c.key === "scored")?.full;
    expect([words("football"), words("basketball"), words("volleyball")]).toEqual([
      "שערים",
      "סלים",
      "נקודות קטנות",
    ]);
  });

  it("puts a heading above its rows, with the rows before the first heading apart", () => {
    const m = model([
      table({
        rows: [row(1), row(2), row(3), row(4)],
        groups: [group(0, "playoff", "פלייאוף עליון"), group(2, "playoff")],
      }),
    ]);
    const groups = m?.tables[0]?.groups ?? [];
    expect(groups.map((g) => [g.heading, g.rows.length])).toEqual([
      ["פלייאוף עליון", 2],
      ["פלייאוף", 2],
    ]);
    const open = model([
      table({ rows: [row(1), row(2), row(3)], groups: [group(1, "relegated")] }),
    ]);
    expect(open?.tables[0]?.groups.map((g) => [g.heading, g.relegated])).toEqual([
      [null, undefined],
      ["ירדו ליגה", true],
    ]);
  });

  it("words the headings of a finished and of a running season", () => {
    const kinds = [group(0, "advanced"), group(1, "not_advanced"), group(2, "test")];
    const rows = [row(1), row(2), row(3)];
    const done = model([table({ rows, groups: kinds })]);
    expect(done?.tables[0]?.groups.map((g) => g.heading)).toEqual([
      "העפילו",
      "לא העפילו",
      "למשחקי מבחן",
    ]);
    const running = model([table({ rows, groups: [group(1, "not_advanced")], finished: false })]);
    expect(running?.tables[0]?.groups.map((g) => g.heading)).toEqual([null, "מתחת לקו ההעפלה"]);
    const down = model([table({ rows, groups: [group(1, "relegated")], finished: false })]);
    expect(down?.tables[0]?.groups[1]?.heading).toBe("מקומות הירידה");
  });

  it("keeps the club's page ID, or null for plain text", () => {
    const m = model([table({ rows: [row(1, { opponent_id: 7 }), row(2)] })]);
    const [a, b] = m?.tables[0]?.groups[0]?.rows ?? [];
    expect(a?.[2]).toBe(7);
    expect(b?.[2]).toBeNull();
    expect(m?.tables[0]?.sport).toBe("football");
  });

  it("keeps all the notes", () => {
    expect(model([table({ notes: ["א", "ב"] })])?.tables[0]?.notes).toEqual(["א", "ב"]);
  });
});

// Ten rows: "went on" from place 1, "down" from place 9.
describe("windowGroups: the closed table", () => {
  const rows = Array.from({ length: 10 }, (_, i) => row(i + 1, { maccabi: i === 5 }));
  const [first] =
    model([
      table({
        rows,
        groups: [group(0, "advanced"), group(8, "not_advanced")],
        window: { start: 2, stop: 9 },
      }),
    ])?.tables ?? [];
  const groups = first?.groups ?? [];
  const seen = (start: number, stop: number) =>
    windowGroups(groups, start, stop).map((g) => [
      g.heading,
      g.from,
      g.rows.map((r) => r[0]).join(" "),
    ]);

  it("holds Maccabi's index and the window", () => {
    expect(first?.maccabi).toBe(5);
    expect(first?.window).toEqual([2, 9]);
  });

  it("starts at the top with the group's own heading", () => {
    expect(seen(0, 7)).toEqual([["העפילו", 0, "1 2 3 4 5 6 7"]]);
  });

  it("puts the running heading on top when it starts inside a group", () => {
    expect(seen(2, 9)).toEqual([
      ["העפילו", 2, "3 4 5 6 7 8"],
      ["לא העפילו", 8, "9"],
    ]);
  });

  it("ends at the bottom, a heading in its place", () => {
    expect(seen(3, 10)).toEqual([
      ["העפילו", 3, "4 5 6 7 8"],
      ["לא העפילו", 8, "9 10"],
    ]);
  });

  it("is the whole table when open", () => {
    expect(seen(0, 10)).toEqual([
      ["העפילו", 0, "1 2 3 4 5 6 7 8"],
      ["לא העפילו", 8, "9 10"],
    ]);
  });
});
