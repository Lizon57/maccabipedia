import { describe, expect, it } from "vitest";
import { cardFacts } from "./card";
import { row } from "./songs.fixtures";

describe("cardFacts", () => {
  it("says the season, the sport (football too), the organisation and the kind", () => {
    expect(cardFacts(row({ organisation: "ארגון", season: "2020/21", kind: "player" }))).toEqual({
      season: "2020/21",
      sport: "כדורגל",
      organisation: "ארגון",
      kind: "שיר שחקן",
    });
  });

  it("has no badge for an unknown season or organisation", () => {
    const facts = cardFacts(row({ sport: "volleyball" }));
    expect(facts.season).toBeNull();
    expect(facts.organisation).toBeNull();
    expect(facts.sport).toBe("כדורעף");
  });
});
