import { describe, expect, it, vi } from "vitest";
import type { GameSummary } from "../api/types";
import { MACCABI_NAME } from "../labels";
import { links } from "../routes";
import { gameCardModel } from "./game-card";

function game(over: Partial<GameSummary> = {}): GameSummary {
  return {
    id: 42,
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
    ...over,
  };
}

const card = (over: Partial<GameSummary> = {}) => gameCardModel(game(over), "football");
const names = (over: Partial<GameSummary>) => card(over).rows.map((row) => row.name);
const winners = (over: Partial<GameSummary>) => card(over).rows.map((row) => row.winner);

describe("gameCardModel", () => {
  it("writes a home win: date in words, stage, rows, yellow edge, no note", () => {
    expect(card()).toEqual({
      id: 42,
      href: "/football/games/42",
      date: "29 באוגוסט 2021",
      stage: "מחזור 1",
      rows: [
        { name: MACCABI_NAME, unknown: false, score: 3, winner: true },
        { name: "הפועל חיפה", unknown: false, score: 2, winner: false },
      ],
      edge: "win",
      note: null,
      spoken: "3:2 ניצחון",
    });
  });

  it("puts the home team on top: an away game has Maccabi below, with its own score", () => {
    const away = card({ home_away: "away", score: { maccabi: 0, opponent: 1 }, result: "loss" });
    expect(away.rows.map((row) => [row.name, row.score, row.winner])).toEqual([
      ["הפועל חיפה", 1, true],
      [MACCABI_NAME, 0, false],
    ]);
    expect(away.edge).toBe("loss");
    expect(away.note).toBeNull();
    // Maccabi first in the spoken score, whatever the order of the rows.
    expect(away.spoken).toBe("0:1 הפסד");
  });

  it("keeps Maccabi on top for a neutral or radius game, and says which", () => {
    for (const [home_away, word] of [
      ["neutral", "נייטרלי"],
      ["radius", "רדיוס"],
    ] as const) {
      expect(names({ home_away })).toEqual([MACCABI_NAME, "הפועל חיפה"]);
      expect(card({ home_away }).note).toBe(word);
    }
  });

  it("keeps Maccabi on top when home / away is unknown, and says so", () => {
    expect(names({ home_away: null })).toEqual([MACCABI_NAME, "הפועל חיפה"]);
    expect(card({ home_away: null }).note).toBe("בית או חוץ: לא ידוע");
  });

  it("has no winner and a plain edge on a draw", () => {
    const draw = { score: { maccabi: 1, opponent: 1 }, result: "draw" } as const;
    expect(winners(draw)).toEqual([false, false]);
    expect(card(draw)).toMatchObject({ edge: "plain", note: null, spoken: "1:1 תיקו" });
  });

  it("has no score, no winner, a plain edge and the note when there is no score", () => {
    const none = card({ score: null, result: null });
    expect(none.rows.map((row) => row.score)).toEqual([null, null]);
    expect(none.rows.map((row) => row.winner)).toEqual([false, false]);
    expect(none).toMatchObject({ edge: "plain", note: "תוצאה לא ידועה", spoken: null });
  });

  it("marks an unknown opponent name", () => {
    const [maccabi, opponent] = card({ opponent: { id: 8, name: "לא ידוע" } }).rows;
    expect(maccabi.unknown).toBe(false);
    expect(opponent).toMatchObject({ name: "לא ידוע", unknown: true });
  });

  it("writes a technical result in words", () => {
    expect(card({ awarded: "win", score: { maccabi: 3, opponent: 0 } })).toMatchObject({
      edge: "win",
      note: "ניצחון טכני",
      spoken: "3:0",
    });
    expect(
      card({ awarded: "loss", result: "loss", score: { maccabi: 0, opponent: 3 } }),
    ).toMatchObject({ edge: "loss", note: "הפסד טכני", spoken: "0:3" });
  });

  it("shows a shoot-out as the played draw with the winner bold, explained by the note", () => {
    const draw = { maccabi: 1, opponent: 1 };
    const won = card({ score: draw, result: "win", penalties: "won" });
    expect(won.rows.map((row) => row.winner)).toEqual([true, false]);
    expect(won).toMatchObject({ edge: "win", note: "ניצחון בפנדלים", spoken: "1:1" });
    const lost = card({ score: draw, result: "loss", penalties: "lost" });
    expect(lost.rows.map((row) => row.winner)).toEqual([false, true]);
    expect(lost).toMatchObject({ edge: "loss", note: "הפסד בפנדלים", spoken: "1:1" });
  });

  it("joins the home / away part and the result part, in that order", () => {
    const over = { home_away: "neutral", result: "loss", penalties: "lost" } as const;
    expect(card(over).note).toBe("נייטרלי · הפסד בפנדלים");
    expect(card({ home_away: null, score: null, result: null }).note).toBe(
      "בית או חוץ: לא ידוע · תוצאה לא ידועה",
    );
  });

  it("keeps a long English name whole", () => {
    const name = "Maccabi-Rival Volleyball Club Friedrichshafen/Bodensee";
    expect(card({ opponent: { id: 9, name } }).rows[1].name).toBe(name);
  });

  it("has a null stage when the wiki has none", () => {
    expect(card({ fixture: null }).stage).toBeNull();
    expect(card({ fixture: "" }).stage).toBeNull();
  });

  it("links by the sport it is given", () => {
    expect(gameCardModel(game(), "basketball").href).toBe("/basketball/games/42");
  });

  it("has a null href when the game page is not built", () => {
    const spy = vi.spyOn(links, "game").mockReturnValue(null);
    const model = card();
    spy.mockRestore();
    expect(model.href).toBeNull();
    expect(model.spoken).toBe("3:2 ניצחון");
  });
});
