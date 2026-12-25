import { describe, expect, it } from "vitest";
import { cx } from "./cx";

describe("cx", () => {
  it("joins the parts with one space", () => {
    expect(cx("a", "b", "c")).toBe("a b c");
  });
  it("leaves out empty, missing and false parts", () => {
    expect(cx("a", "", undefined, null, false, "b")).toBe("a b");
  });
  it("is an empty string when nothing is left", () => {
    expect(cx(false, undefined)).toBe("");
  });
});
