import { describe, expect, it } from "vitest";
import type { Boxscore } from "../api/types";
import { mkBoxscore } from "./boxscore.fixtures";
import { buildCoaches } from "./coaches";

const coach = (name: string, placeholder = false) => ({
  id: 77,
  name,
  placeholder,
  has_page: false,
});

function game(maccabi: string | null, opponent: string | null, placeholder = false): Boxscore {
  const box = mkBoxscore({ maccabi: [], opponent: [], events: [] });
  const [m, o] = box.sides;
  if (m && maccabi) m.coach = coach(maccabi, placeholder);
  if (o && opponent) o.coach = coach(opponent, placeholder);
  return box;
}

describe("buildCoaches", () => {
  it("gives a line per team with a known coach, Maccabi first", () => {
    expect(buildCoaches(game("יעקב", "יחיאל"), [])).toEqual([
      { side: "maccabi", teamName: "מכבי תל אביב", coach: "יעקב", href: null },
      { side: "opponent", teamName: "הפועל תל אביב", coach: "יחיאל", href: null },
    ]);
  });

  it("gives one line when only one coach is known, and none when none is", () => {
    expect(buildCoaches(game(null, "יחיאל"), []).map((c) => c.side)).toEqual(["opponent"]);
    expect(buildCoaches(game(null, null), [])).toEqual([]);
  });

  it("leads to the coach page of a coach who has one", () => {
    const box = game("יעקב", null);
    const [maccabi] = box.sides;
    if (maccabi?.coach) maccabi.coach.has_page = true;
    expect(buildCoaches(box, [])[0]?.href).toBe("/coaches/77");
  });

  it("counts a placeholder coach as unknown", () => {
    expect(buildCoaches(game("לא ידוע", "לא ידוע", true), [])).toEqual([]);
  });

  it("leaves out a side whose table is drawn: the table's heading has the coach", () => {
    expect(buildCoaches(game("יעקב", "יחיאל"), ["maccabi"]).map((c) => c.side)).toEqual([
      "opponent",
    ]);
    expect(buildCoaches(game("יעקב", "יחיאל"), ["maccabi", "opponent"])).toEqual([]);
  });
});
