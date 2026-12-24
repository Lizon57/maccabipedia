import { describe, expect, it } from "vitest";
import { ageOn, israelToday } from "./today";

describe("israelToday", () => {
  it("is the date in Israel, not in UTC", () => {
    // 2026-12-24 22:30 UTC is already 00:30 on the 25th in Israel (UTC+2 in winter).
    expect(israelToday(Date.UTC(2026, 11, 24, 22, 30))).toBe("2026-12-25");
    expect(israelToday(Date.UTC(2026, 11, 24, 21, 59))).toBe("2026-12-24");
  });
  it("follows summer time (UTC+3)", () => {
    expect(israelToday(Date.UTC(2026, 6, 24, 21, 0))).toBe("2026-07-25");
    expect(israelToday(Date.UTC(2026, 6, 24, 20, 59))).toBe("2026-07-24");
  });
  it("is a plain YYYY-MM-DD string", () => {
    expect(israelToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("ageOn", () => {
  it("counts whole years", () => {
    expect(ageOn("1987-07-25", "2026-12-24")).toBe(39);
    expect(ageOn("1987-07-25", "2026-07-25")).toBe(39); // the birthday itself
    expect(ageOn("1987-07-25", "2026-07-24")).toBe(38); // the day before
  });
  it("handles a 29 February birth", () => {
    expect(ageOn("2000-02-29", "2026-02-28")).toBe(25);
    expect(ageOn("2000-02-29", "2026-03-01")).toBe(26);
  });
  it("is null for a year only, or a birth in the future", () => {
    expect(ageOn("1909", "2026-12-24")).toBeNull();
    expect(ageOn("2030-01-01", "2026-12-24")).toBeNull();
  });
});
