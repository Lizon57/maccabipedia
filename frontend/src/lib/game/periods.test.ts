import { describe, expect, it } from "vitest";
import {
  BASKETBALL_NAMES,
  basketballGame,
  GOLDEN_SET,
  GOLDEN_SET_LOST,
  halvesOnly,
  threeOvertimes,
  VOLLEYBALL_NAMES,
  volleyballGame,
} from "./period-stats.fixtures";
import { buildPeriods } from "./periods";

describe("basketball quarters", () => {
  const model = buildPeriods(basketballGame(), "basketball", BASKETBALL_NAMES);

  it("gives one card per quarter with its score, Maccabi first", () => {
    expect(model?.cards.map((c) => [c.label, c.scoreText])).toEqual([
      ["רבע 1", "17:27"],
      ["רבע 2", "40:21"],
      ["רבע 3", "19:26"],
      ["רבע 4", "16:17"],
    ]);
  });

  it("scales the bars to the highest period score of either team", () => {
    const [q1, q2] = model?.cards ?? [];
    expect(q2?.maccabiShare).toBe(100);
    expect(q2?.opponentShare).toBe(52.5);
    expect(q1?.maccabiShare).toBe(42.5);
    expect(q1?.opponentShare).toBe(67.5);
  });

  it("tells the running score and the lead after each quarter", () => {
    expect(model?.cards.map((c) => [c.lead.scoreText, c.lead.tone, c.lead.text])).toEqual([
      ["17:27", "behind", "פיגור 10"],
      ["57:48", "ahead", "יתרון 9"],
      ["76:74", "ahead", "יתרון 2"],
      ["92:91", "ahead", "יתרון 1"],
    ]);
    expect(model?.cards[0]?.afterLabel).toBe("אחרי הרבע");
  });

  it("says level when the score is level", () => {
    const level = buildPeriods(
      basketballGame([{ kind: "quarter", number: 1, maccabi: 10, opponent: 10 }]),
      "basketball",
      BASKETBALL_NAMES,
    );
    expect(level?.cards[0]?.lead).toMatchObject({
      tone: "level",
      text: "שוויון",
      scoreText: "10:10",
    });
  });
});

describe("basketball overtimes and halves", () => {
  it("adds one card per overtime after the quarters", () => {
    const model = buildPeriods(basketballGame(threeOvertimes()), "basketball", BASKETBALL_NAMES);
    expect(model?.cards.map((c) => c.label)).toEqual([
      "רבע 1",
      "רבע 2",
      "רבע 3",
      "רבע 4",
      "הארכה 1",
      "הארכה 2",
      "הארכה 3",
    ]);
    const last = model?.cards.at(-1);
    expect(last?.lead).toMatchObject({ scoreText: "105:103", text: "יתרון 2" });
    expect(last?.afterLabel).toBe("אחרי ההארכה");
    // the regulation ended level
    expect(model?.cards[3]?.lead).toMatchObject({ tone: "level", scoreText: "85:85" });
  });

  it("shows a halves-only game as two מחצית cards", () => {
    const model = buildPeriods(basketballGame(halvesOnly()), "basketball", BASKETBALL_NAMES);
    expect(model?.cards.map((c) => [c.label, c.afterLabel, c.lead.scoreText])).toEqual([
      ["מחצית 1", "אחרי המחצית", "56:40"],
      ["מחצית 2", "אחרי המחצית", "119:93"],
    ]);
  });

  it("draws no strip when the API has no periods", () => {
    expect(buildPeriods(basketballGame([]), "basketball", BASKETBALL_NAMES)).toBeNull();
  });
});

describe("volleyball sets", () => {
  const model = buildPeriods(volleyballGame(), "volleyball", VOLLEYBALL_NAMES);

  it("flags the sets Maccabi won and counts sets, not points, in the chip", () => {
    expect(model?.cards.map((c) => [c.label, c.won, c.lead.scoreText, c.lead.tone])).toEqual([
      ["מערכה 1", true, "1:0", "ahead"],
      ["מערכה 2", false, "1:1", "level"],
      ["מערכה 3", true, "2:1", "ahead"],
      ["מערכה 4", false, "2:2", "level"],
      ["מערכה 5", true, "3:2", "ahead"],
    ]);
    expect(model?.cards[0]?.lead).toMatchObject({ textPrefix: "מכבי ", text: "מובילה" });
    expect(model?.cards[0]?.afterLabel).toBe("במערכות");
  });

  it("scales the bars to the highest set score", () => {
    expect(model?.cards[3]?.opponentShare).toBe(100);
    expect(model?.cards[0]?.maccabiShare).toBe(96.2);
  });

  it("calls the set Maccabi trails in behind", () => {
    const behind = buildPeriods(
      volleyballGame([{ kind: "set", number: 1, maccabi: 20, opponent: 25 }]),
      "volleyball",
      VOLLEYBALL_NAMES,
    );
    expect(behind?.cards[0]?.lead).toMatchObject({
      tone: "behind",
      text: "בפיגור",
      textPrefix: "",
    });
  });

  it("names the golden set, which never changes the sets count and names its winner", () => {
    const golden = buildPeriods(volleyballGame(GOLDEN_SET), "volleyball", VOLLEYBALL_NAMES);
    const [fourth, last] = golden?.cards.slice(-2) ?? [];
    expect(last?.label).toBe("מערכת זהב");
    expect(last).toMatchObject({ won: true });
    expect(last?.lead).toEqual({
      tone: "ahead",
      scoreText: null,
      text: "מכבי ניצחה",
      textPrefix: "",
    });
    // The count after set 4 stays 3:1; the golden set adds nothing.
    expect(fourth?.lead.scoreText).toBe("3:1");
  });

  it("names Maccabi the golden set's winner in a match it lost 1:3", () => {
    const model = buildPeriods(volleyballGame(GOLDEN_SET_LOST), "volleyball", VOLLEYBALL_NAMES);
    const [fourth, last] = model?.cards.slice(-2) ?? [];
    expect(fourth?.lead).toMatchObject({ scoreText: "1:3", tone: "behind" });
    expect(last?.lead).toMatchObject({ text: "מכבי ניצחה", scoreText: null });
  });

  it("names the opponent as the winner when it takes the golden set", () => {
    const lost = GOLDEN_SET.map((s) =>
      s.kind === "golden_set" ? { ...s, maccabi: 12, opponent: 15 } : s,
    );
    const last = buildPeriods(volleyballGame(lost), "volleyball", VOLLEYBALL_NAMES)?.cards.at(-1);
    expect(last?.lead).toEqual({
      tone: "behind",
      scoreText: null,
      text: "היריבה ניצחה",
      textPrefix: "",
    });
    expect(last?.won).toBe(false);
  });
});
