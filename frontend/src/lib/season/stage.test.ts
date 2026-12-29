import { describe, expect, it } from "vitest";
import { leagueStageText, plainStage } from "./stage";

describe("leagueStageText", () => {
  it.each([
    ["מקום 3", "מקום 3 בליגה"],
    ["מקום 1-2", "מקום 1-2 בליגה"],
    ["מקום 4 (הליגה הופסקה)", "מקום 4 בליגה (הליגה הופסקה)"],
    ["גמר", "גמר הליגה"],
    ["גמר*", "גמר הליגה"],
    ["חצי גמר", "חצי גמר הליגה"],
    ["רבע גמר פלייאוף", "רבע גמר פלייאוף"],
  ])("%s: %s", (stage, text) => {
    expect(leagueStageText(stage)).toBe(text);
  });
});

describe("plainStage", () => {
  it("drops the closing star and nothing else", () => {
    expect(plainStage("גמר *")).toBe("גמר");
    expect(plainStage("מקום 2")).toBe("מקום 2");
  });
});
