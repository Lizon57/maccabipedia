import { describe, expect, it } from "vitest";
import {
  formatCrowd,
  hebrewDate,
  hebrewFullDate,
  hebrewWeekday,
  scoreText,
  shortDate,
} from "./format";

describe("hebrewDate", () => {
  it("writes the day, the month with ב, and the year", () => {
    expect(hebrewDate("1977-06-01")).toBe("1 ביוני 1977");
    expect(hebrewDate("1976-12-09")).toBe("9 בדצמבר 1976");
    expect(hebrewDate("1900-01-31")).toBe("31 בינואר 1900");
  });

  it("covers all twelve months", () => {
    const months = Array.from({ length: 12 }, (_, i) =>
      hebrewDate(`2001-${String(i + 1).padStart(2, "0")}-01`),
    );
    expect(new Set(months).size).toBe(12);
  });

  it("rejects bad input", () => {
    for (const bad of ["1977-6-1", "01/06/1977", "", "1977-13-01", "1977-00-10", "1977-02-29"]) {
      expect(() => hebrewDate(bad)).toThrow();
    }
  });

  it("does not depend on the time zone", () => {
    const original = process.env.TZ;
    try {
      for (const tz of ["America/Los_Angeles", "Asia/Jerusalem", "Pacific/Kiritimati"]) {
        process.env.TZ = tz;
        expect(hebrewFullDate("1977-06-01")).toBe("יום רביעי, 1 ביוני 1977");
      }
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});

describe("hebrewWeekday", () => {
  it("matches known dates", () => {
    expect(hebrewWeekday("1977-06-01")).toBe("יום רביעי");
    expect(hebrewWeekday("1900-01-01")).toBe("יום שני");
    expect(hebrewWeekday("2000-01-01")).toBe("יום שבת");
    expect(hebrewWeekday("2026-12-20")).toBe("יום ראשון");
    expect(hebrewWeekday("1993-12-25")).toBe("יום שבת");
  });

  it("handles leap days and the 1900 non-leap year", () => {
    expect(hebrewWeekday("2000-02-29")).toBe("יום שלישי");
    expect(hebrewWeekday("2000-03-01")).toBe("יום רביעי");
    expect(hebrewWeekday("1900-02-28")).toBe("יום רביעי");
    expect(hebrewWeekday("1900-03-01")).toBe("יום חמישי");
    expect(hebrewWeekday("1976-02-29")).toBe("יום ראשון");
  });

  it("agrees with Date over every day of 1900 to 2030 (UTC)", () => {
    const names = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
    for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2030, 11, 31); t += 86_400_000) {
      const d = new Date(t);
      const iso = d.toISOString().slice(0, 10);
      expect(hebrewWeekday(iso)).toBe(`יום ${names[d.getUTCDay()]}`);
    }
  });
});

describe("hebrewFullDate", () => {
  it("joins weekday and date", () => {
    expect(hebrewFullDate("1977-06-01")).toBe("יום רביעי, 1 ביוני 1977");
  });
});

describe("shortDate", () => {
  it("pads day and month", () => {
    expect(shortDate("1977-06-01")).toBe("01.06.1977");
    expect(shortDate("1993-12-25")).toBe("25.12.1993");
    expect(shortDate("1900-02-28")).toBe("28.02.1900");
  });
});

describe("formatCrowd", () => {
  it("adds thousands commas", () => {
    expect(formatCrowd(30000)).toBe("30,000");
    expect(formatCrowd(1500)).toBe("1,500");
    expect(formatCrowd(999)).toBe("999");
    expect(formatCrowd(1234567)).toBe("1,234,567");
    expect(formatCrowd(1)).toBe("1");
  });
});

describe("scoreText", () => {
  it("is Maccabi first", () => {
    expect(scoreText({ maccabi: 2, opponent: 1 })).toBe("2:1");
    expect(scoreText({ maccabi: 0, opponent: 0 })).toBe("0:0");
    expect(scoreText({ maccabi: 111, opponent: 73 })).toBe("111:73");
  });
});
