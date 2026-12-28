import { describe, expect, it } from "vitest";
import { buildBasketball } from "./basketball";
import { derby } from "./boxscore.fixtures";
import { buildLineups } from "./lineups";
import { basketballGame, volleyballGame } from "./period-stats.fixtures";
import { coachName, personName } from "./side";
import { buildVolleyball } from "./volleyball";

const person = (name: string, placeholder = false) => ({
  id: 1,
  name,
  placeholder,
  has_page: false,
});

describe("the name rule", () => {
  it("keeps the name as the data has it, and gives no name and no link to the stand-in", () => {
    expect(personName(person("אלי כהן (החיפאי)")).name).toBe("אלי כהן (החיפאי)");
    const standIn = { ...person("לא-ידוע", true), has_page: true };
    expect(personName({ ...standIn, placeholder: false }).href).not.toBeNull();
    expect(personName(standIn)).toEqual({ name: "", placeholder: true, href: null });
  });
});

describe("the coach rule", () => {
  it("knows no stand-in coach, in the tables of every sport", () => {
    expect(coachName(person("מאמן", true))).toBeNull();
    const boxscores = [
      { box: derby(), build: buildLineups },
      { box: basketballGame(), build: (b: ReturnType<typeof derby>) => buildBasketball(b)?.sides },
      { box: volleyballGame(), build: (b: ReturnType<typeof derby>) => buildVolleyball(b)?.sides },
    ];
    for (const { box, build } of boxscores) {
      for (const side of box.sides) side.coach = person("מאמן", true);
      const sides = build(box) ?? [];
      expect(sides.length).toBeGreaterThan(0);
      expect(sides.map((side) => side.coach)).toEqual(sides.map(() => null));
    }
  });
});
