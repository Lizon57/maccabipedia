import { describe, expect, it } from "vitest";
import { resultText, UNKNOWN } from "./labels";

describe("resultText", () => {
  it("returns UNKNOWN without a result", () => {
    expect(resultText({ result: null, awarded: null, penalties: null })).toBe(UNKNOWN);
    expect(UNKNOWN).toBe("לא ידוע");
  });

  it("returns the plain labels", () => {
    expect(resultText({ result: "win", awarded: null, penalties: null })).toBe("ניצחון");
    expect(resultText({ result: "draw", awarded: null, penalties: null })).toBe("תיקו");
    expect(resultText({ result: "loss", awarded: null, penalties: null })).toBe("הפסד");
  });

  it("marks awarded (technical) games", () => {
    expect(resultText({ result: "win", awarded: "win", penalties: null })).toBe("ניצחון טכני");
    expect(resultText({ result: "loss", awarded: "loss", penalties: null })).toBe("הפסד טכני");
  });

  it("marks games decided on penalties", () => {
    expect(resultText({ result: "win", awarded: null, penalties: "won" })).toBe("ניצחון בפנדלים");
    expect(resultText({ result: "loss", awarded: null, penalties: "lost" })).toBe("הפסד בפנדלים");
  });
});
