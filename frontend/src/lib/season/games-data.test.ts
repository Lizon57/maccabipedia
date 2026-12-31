import { describe, expect, it } from "vitest";
import type { GameSummary } from "@/lib/api/types";
import { gameCardModel } from "../game-card";
import type { KindTab } from "./games";
import { packGames, unpackCard } from "./games-data";

let nextId = 500;
function game(over: Partial<GameSummary> = {}): GameSummary {
  nextId += 1;
  return {
    id: nextId,
    played_on: "2021-08-29",
    kickoff: null,
    competition: { id: 1, name: "ליגת העל", official: true, kind: "league" },
    fixture: "מחזור 1",
    opponent: { id: 7, name: "הפועל חיפה" },
    home_away: "home",
    venue: null,
    score: { maccabi: 3, opponent: 2 },
    result: "win",
    awarded: null,
    penalties: null,
    title: null,
    ...over,
  };
}

/** Pack one game as a season would, then unpack it. */
function roundTrip(over: Partial<GameSummary>, sport: "football" | "basketball" = "football") {
  const model = gameCardModel(game(over), sport);
  const kinds: KindTab[] = [
    {
      kind: "league",
      label: "ליגה",
      groups: [{ competitionId: 1, href: null, name: "ליגת העל", count: 1, cards: [model] }],
    },
  ];
  const [row] = packGames(kinds, (count) => `${count}`)[0]?.groups[0]?.cards ?? [];
  if (row === undefined) throw new Error("no card");
  return { model, back: unpackCard(row, sport), row };
}

describe("a card packed and unpacked", () => {
  const cases: [string, Partial<GameSummary>][] = [
    ["a home win", {}],
    ["an away loss", { home_away: "away", result: "loss", score: { maccabi: 0, opponent: 1 } }],
    [
      "a neutral draw",
      { home_away: "neutral", result: "draw", score: { maccabi: 1, opponent: 1 } },
    ],
    ["no score", { score: null, result: null }],
    ["a score and no result", { result: null }],
    ["an unknown opponent", { opponent: { id: 8, name: "לא ידוע" } }],
    ["a technical win", { awarded: "win", score: { maccabi: 3, opponent: 0 } }],
    [
      "a technical loss, away",
      { awarded: "loss", home_away: "away", result: "loss", score: { maccabi: 0, opponent: 3 } },
    ],
    ["a penalty win", { penalties: "won", result: "win", score: { maccabi: 1, opponent: 1 } }],
    ["a title game", { title: "championship" }],
    ["no stage", { fixture: "" }],
  ];
  for (const [name, over] of cases) {
    it(`equals the model for ${name}`, () => {
      const { model, back } = roundTrip(over);
      expect(back).toEqual(model);
    });
  }

  it("leaves out the trailing nulls of a plain game", () => {
    expect(roundTrip({}).row).toHaveLength(8);
  });

  it("sends the spoken result only when it is not the plain one", () => {
    expect(roundTrip({}).row).not.toContain("3:2 ניצחון");
    const { row, model } = roundTrip({
      penalties: "won",
      result: "win",
      score: { maccabi: 1, opponent: 1 },
    });
    expect(row[10]).toBe(model.spoken);
  });

  it("takes the address from the sport", () => {
    const { model, back } = roundTrip({}, "basketball");
    expect(back.href).toBe(`/basketball/games/${model.id}`);
  });
});
