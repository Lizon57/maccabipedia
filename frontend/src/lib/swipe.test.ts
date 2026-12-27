import { describe, expect, it } from "vitest";
import { swipeStep } from "./swipe";

describe("swipeStep", () => {
  it("goes on to the right and back to the left", () => {
    expect(swipeStep(41, 0)).toBe(1);
    expect(swipeStep(-41, 10)).toBe(-1);
  });

  it("leaves a tap alone", () => {
    expect(swipeStep(40, 0)).toBe(0);
    expect(swipeStep(-3, 2)).toBe(0);
  });

  it("leaves a scroll alone: not more sideways than down", () => {
    expect(swipeStep(60, 60)).toBe(0);
    expect(swipeStep(80, -200)).toBe(0);
  });
});
