import { describe, expect, it } from "vitest";
import { countText } from "./words";

describe("countText", () => {
  it("counts from one, and says so when the page holds a part of the list", () => {
    expect(countText(1, 20, false)).toBe("2 מתוך 20");
    expect(countText(1, 20, true)).toBe("2 מתוך 20 שבדף");
    expect(countText(0, 1200, false)).toBe("1 מתוך 1,200");
  });

  it("says nothing of one picture", () => {
    expect(countText(0, 1, true)).toBeNull();
  });
});
