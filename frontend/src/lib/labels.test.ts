import { describe, expect, it } from "vitest";
import { HOME_AWAY_LABEL, MACCABI_NAME, resultText, SPORT_LABEL, UNKNOWN } from "./labels";

const none = { awarded: null, penalties: null } as const;

describe("resultText", () => {
  it("says the plain results", () => {
    expect(resultText({ result: "win", ...none })).toBe("ניצחון");
    expect(resultText({ result: "draw", ...none })).toBe("תיקו");
    expect(resultText({ result: "loss", ...none })).toBe("הפסד");
  });
  it("adds the technical suffix for an awarded game", () => {
    expect(resultText({ result: "win", awarded: "win", penalties: null })).toBe("ניצחון טכני");
    expect(resultText({ result: "loss", awarded: "loss", penalties: null })).toBe("הפסד טכני");
  });
  it("adds the penalties suffix", () => {
    expect(resultText({ result: "win", awarded: null, penalties: "won" })).toBe("ניצחון בפנדלים");
    expect(resultText({ result: "loss", awarded: null, penalties: "lost" })).toBe("הפסד בפנדלים");
  });
  it("says the result is unknown when there is none", () => {
    expect(resultText({ result: null, ...none })).toBe("תוצאה לא ידועה");
  });
});

describe("labels", () => {
  it("covers every sport and home / away value", () => {
    expect(Object.keys(SPORT_LABEL)).toEqual(["football", "basketball", "volleyball"]);
    expect(HOME_AWAY_LABEL.neutral).toBe("נייטרלי");
    expect(HOME_AWAY_LABEL.radius).toBe("רדיוס");
    expect(UNKNOWN).toBe("לא ידוע");
    expect(MACCABI_NAME).toBe("מכבי תל אביב");
  });
});
