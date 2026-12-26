import { describe, expect, it } from "vitest";
import type { SeasonTable, TableGroup, TableRow } from "../api/types";
import { seasonWith } from "./squad.fixtures";
import { tablesModel } from "./tables";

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
    const texts = m?.tables[0]?.groups[0]?.rows[0]?.cells.map((cell) => cell.text);
    expect(texts).toEqual(["10", "5", "0", "3", "2,333:2,110", "\u22127", null]);
    const plus = model([table({ rows: [row(1, { difference: 50 }), row(2, { difference: 0 })] })]);
    const rows = plus?.tables[0]?.groups[0]?.rows ?? [];
    expect(rows.map((r) => r.cells[5]?.text)).toEqual(["+50", "0"]);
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
    expect(open?.tables[0]?.groups.map((g) => g.heading)).toEqual([null, "ירדו ליגה"]);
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

  it("links a club with a page and leaves the others as text", () => {
    const m = model([table({ rows: [row(1, { opponent_id: 7 }), row(2)] })]);
    const [a, b] = m?.tables[0]?.groups[0]?.rows ?? [];
    expect(a?.href).toBe("/football/opponents/7");
    expect(b?.href).toBeNull();
  });

  it("keeps all the notes", () => {
    expect(model([table({ notes: ["א", "ב"] })])?.tables[0]?.notes).toEqual(["א", "ב"]);
  });
});
