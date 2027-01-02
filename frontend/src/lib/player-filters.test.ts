import { describe, expect, it } from "vitest";
import { askFitting, fittingLeaderFilters, NO_LEADER_FILTERS } from "./player-filters";

const asked = { ...NO_LEADER_FILTERS, position: "guard" as const, when: 1950 };

describe("fittingLeaderFilters", () => {
  it("drops what the sport does not have", () => {
    expect(fittingLeaderFilters("football", asked).position).toBeNull();
    expect(fittingLeaderFilters("basketball", asked).position).toBe("guard");
    const known = { decades: [1990], cups: ["plate" as const] };
    const chosen = { ...asked, cup: "international" as const };
    expect(fittingLeaderFilters("basketball", chosen, known)).toMatchObject({
      when: null,
      cup: null,
    });
    expect(fittingLeaderFilters("basketball", { ...asked, when: "now" }, known).when).toBe("now");
  });
});

describe("askFitting", () => {
  it("asks again only when the answer shows a choice the sport does not have", async () => {
    const calls: unknown[] = [];
    const ask = async (filters: unknown) => {
      calls.push(filters);
      return { decades: [1990] };
    };
    const known = (answer: { decades: number[] }) => answer;
    await askFitting("basketball", { ...asked, when: 1990 }, ask, known);
    expect(calls).toHaveLength(1);
    const { filters } = await askFitting("basketball", asked, ask, known);
    expect([calls.length, filters.when]).toEqual([3, null]);
  });
});
