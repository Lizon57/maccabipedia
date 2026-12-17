import { describe, expect, it } from "vitest";
import { formatDate } from "./format";

describe("formatDate", () => {
  it("formats day/month/year", () => {
    expect(formatDate("1976-12-09")).toBe("09/12/1976");
    expect(formatDate("2025-01-01")).toBe("01/01/2025");
  });

  it("does not depend on the time zone", () => {
    const original = process.env.TZ;
    try {
      for (const tz of ["America/Los_Angeles", "Asia/Jerusalem", "Pacific/Kiritimati"]) {
        process.env.TZ = tz;
        expect(formatDate("1976-12-09")).toBe("09/12/1976");
      }
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });

  it("rejects anything that is not a plain date", () => {
    expect(() => formatDate("1976-12-09T00:00:00Z")).toThrow();
    expect(() => formatDate("09/12/1976")).toThrow();
    expect(() => formatDate("")).toThrow();
  });
});
