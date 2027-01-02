import { describe, expect, it } from "vitest";
import type { Sport, SquadPlayer } from "@/lib/api/types";
import { squadModel } from "./squad";
import { player, seasonWith } from "./squad.fixtures";
import { ofOrigin, packSquad, unpackPosition } from "./squad-data";

function roundTrip(players: SquadPlayer[], sport: Sport = "football") {
  const rows = squadModel(seasonWith(sport, { players }))?.rows ?? [];
  // Through JSON: what the browser gets.
  const packed = JSON.parse(JSON.stringify(packSquad(rows))) as ReturnType<typeof packSquad>;
  return { rows, packed, back: packed.map(unpackPosition) };
}

const full = {
  games: 46,
  scored: 17,
  clean_sheets: 3,
  number: 0,
  captain: true,
  foreign: true,
  top_scorer: true,
};

describe("a squad packed and unpacked", () => {
  const cases: [string, Partial<SquadPlayer>, Sport?][] = [
    ["a player with everything", full],
    [
      "a basketball player with a height",
      { ...full, position: "guard", height_cm: 198 },
      "basketball",
    ],
    ["a player with nothing but a name", { number: null, games: 0 }],
    ["one game, the same words on a phone", { games: 1 }],
    ["a number and no goals", { number: 9, scored: 0 }],
    ["goals not fully known", { scored: 4, scored_partial: true }],
    [
      "a player with no page",
      { person: { id: 5, name: "דן", placeholder: false, has_page: false } },
    ],
    ["a player with a page", { person: { id: 5, name: "דן", placeholder: false, has_page: true } }],
  ];
  for (const [name, over, sport = "football"] of cases) {
    it(`equals the model for ${name}`, () => {
      const { rows, back } = roundTrip([player({ position: "attacker", ...over })], sport);
      expect(rows[0]?.cards).toHaveLength(1);
      expect(back).toEqual(rows);
    });
  }

  it("keeps every position and the few-games line", () => {
    const at = (id: number, games: number) =>
      player({
        position: "defender",
        games,
        person: { id, name: `שחקן ${id}`, placeholder: false, has_page: true },
      });
    const { rows, back } = roundTrip([
      player({ position: "goalkeeper", games: 30 }),
      at(11, 20),
      at(12, 2),
      at(13, 1),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows.some((row) => row.few?.items.length === 2)).toBe(true);
    expect(back).toEqual(rows);
  });

  it("leaves out what a plain player does not have", () => {
    const { packed } = roundTrip([player({ position: "attacker", games: 5, scored: 0 })]);
    expect(packed[0]?.cards[0]).toHaveLength(5);
  });
});

describe("the squad's origin filter", () => {
  const person = (id: number) => ({ id, name: `${id}`, placeholder: false, has_page: false });
  const of = (id: number, games: number, origin: SquadPlayer["origin"]) =>
    player({ person: person(id), position: "attacker", games, origin });
  const players = [of(1, 40, "home"), of(2, 30, null), of(3, 2, "foreign"), of(4, 1, "home")];
  const model = squadModel(seasonWith("football", { players }));
  const row = model?.rows[0];

  it("counts each choice for the bar, and offers none that leaves nobody", () => {
    expect(model?.countText).toBe("4 שחקנים");
    expect(model?.origin?.counts).toEqual({
      home: "2 שחקנים",
      foreign: "שחקן אחד",
      naturalized: "0 שחקנים",
    });
    expect(model?.origin?.drop.choices.map((choice) => choice.empty)).toEqual([false, false, true]);
  });

  it("filters the cards and the few-games line, and drops an empty position", () => {
    if (row === undefined) throw new Error("no row");
    const home = ofOrigin(row, "home");
    expect(home?.cards.map((card) => card.id)).toEqual([1]);
    expect(home?.few?.items.map((item) => item.id)).toEqual([4]);
    expect(home?.count.short).toBe("2");
    expect(ofOrigin(row, "foreign")?.cards).toEqual([]);
    expect(ofOrigin(row, "naturalized")).toBeNull();
    expect(ofOrigin(row, null)).toBe(row);
  });

  it("is not offered when nobody of the season is marked", () => {
    const unmarked = squadModel(seasonWith("football", { players: [of(5, 9, null)] }));
    expect(unmarked?.origin).toBeNull();
  });
});
