import { describe, expect, it } from "vitest";
import {
  fixed1,
  fixed2,
  formatNumber,
  hebrewDate,
  hebrewFullDate,
  monthSpan,
  monthYear,
  percent,
  scoreText,
  shortDate,
  signedFixed1,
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

// The weekday is the first word pair of the full date.
const weekdayOf = (iso: string) => hebrewFullDate(iso).split(",")[0];

describe("the weekday of hebrewFullDate", () => {
  it("matches known dates", () => {
    expect(weekdayOf("1977-06-01")).toBe("יום רביעי");
    expect(weekdayOf("1900-01-01")).toBe("יום שני");
    expect(weekdayOf("2000-01-01")).toBe("יום שבת");
    expect(weekdayOf("2026-12-20")).toBe("יום ראשון");
    expect(weekdayOf("1993-12-25")).toBe("יום שבת");
  });

  it("handles leap days and the 1900 non-leap year", () => {
    expect(weekdayOf("2000-02-29")).toBe("יום שלישי");
    expect(weekdayOf("2000-03-01")).toBe("יום רביעי");
    expect(weekdayOf("1900-02-28")).toBe("יום רביעי");
    expect(weekdayOf("1900-03-01")).toBe("יום חמישי");
    expect(weekdayOf("1976-02-29")).toBe("יום ראשון");
  });

  it("agrees with Date over every day of 1900 to 2030 (UTC)", () => {
    const names = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
    const wrong: string[] = [];
    for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2030, 11, 31); t += 86_400_000) {
      const d = new Date(t);
      const iso = d.toISOString().slice(0, 10);
      const want = `יום ${names[d.getUTCDay()]}`;
      if (weekdayOf(iso) !== want) wrong.push(`${iso}: ${weekdayOf(iso)} instead of ${want}`);
    }
    expect(wrong).toEqual([]);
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

describe("formatNumber", () => {
  it("adds thousands commas", () => {
    expect(formatNumber(30000)).toBe("30,000");
    expect(formatNumber(1500)).toBe("1,500");
    expect(formatNumber(999)).toBe("999");
    expect(formatNumber(1234567)).toBe("1,234,567");
    expect(formatNumber(1)).toBe("1");
  });
});

describe("scoreText", () => {
  it("is Maccabi first", () => {
    expect(scoreText({ maccabi: 2, opponent: 1 })).toBe("2:1");
    expect(scoreText({ maccabi: 0, opponent: 0 })).toBe("0:0");
    expect(scoreText({ maccabi: 111, opponent: 73 })).toBe("111:73");
  });
});

describe("monthSpan", () => {
  it("spans two years, one year and one month", () => {
    expect(monthSpan("1976-09-18", "1977-06-04")).toBe("ספטמבר 1976 – יוני 1977");
    expect(monthSpan("1937-03-02", "1937-11-30")).toBe("מרץ – נובמבר 1937");
    expect(monthSpan("1937-05-02", "1937-05-30")).toBe("מאי 1937");
  });
  it("rejects a bad date", () => {
    expect(() => monthSpan("1937-13-01", "1937-12-01")).toThrow();
  });
});

describe("percent", () => {
  it("rounds half up to a whole number", () => {
    expect(percent(21, 35)).toBe(60);
    expect(percent(35, 42)).toBe(83);
    expect(percent(43, 48)).toBe(90);
    expect(percent(1, 8)).toBe(13); // 12.5
    expect(percent(3, 8)).toBe(38); // 37.5
    expect(percent(0, 5)).toBe(0);
    expect(percent(5, 5)).toBe(100);
  });
  it("is 0 with no games", () => {
    expect(percent(0, 0)).toBe(0);
  });
});

describe("fixed2", () => {
  it("gives two decimals", () => {
    expect(fixed2(3988, 42)).toBe("94.95");
    expect(fixed2(3213, 42)).toBe("76.50");
    expect(fixed2(133, 36)).toBe("3.69");
    expect(fixed2(0, 5)).toBe("0.00");
    expect(fixed2(7, 1)).toBe("7.00");
  });
  it("rounds half away from zero, without float traps", () => {
    expect(fixed2(1005, 1000)).toBe("1.01"); // toFixed(2) of 1.005 gives "1.00"
    expect(fixed2(1, 8)).toBe("0.13"); // 0.125
    expect(fixed2(1, 200)).toBe("0.01"); // 0.005
    expect(fixed2(1, 300)).toBe("0.00");
  });
  it("is null with a zero denominator", () => {
    expect(fixed2(5, 0)).toBeNull();
  });
  it("refuses a negative numerator", () => {
    expect(() => fixed2(-1, 2)).toThrow(RangeError);
  });
});

describe("fixed1", () => {
  it("gives one decimal", () => {
    expect(fixed1(5846, 807)).toBe("7.2"); // 7.244
    expect(fixed1(20, 1)).toBe("20.0");
    expect(fixed1(0, 5)).toBe("0.0");
  });
  it("rounds half up, without float traps", () => {
    expect(fixed1(1, 8)).toBe("0.1"); // 0.125
    expect(fixed1(3, 8)).toBe("0.4"); // 0.375
    expect(fixed1(1, 20)).toBe("0.1"); // 0.05
    expect(fixed1(1, 30)).toBe("0.0");
  });
  it("is null with a zero denominator, and refuses a negative numerator", () => {
    expect(fixed1(5, 0)).toBeNull();
    expect(() => fixed1(-1, 2)).toThrow(RangeError);
  });
});

describe("signedFixed1", () => {
  it("keeps the sign, with a real minus", () => {
    expect(signedFixed1(775, 42)).toBe("+18.5");
    expect(signedFixed1(-31, 10)).toBe("\u22123.1");
    expect(signedFixed1(-31, 10)).not.toContain("-");
  });
  it("rounds half away from zero on both sides", () => {
    expect(signedFixed1(1, 8)).toBe("+0.1");
    expect(signedFixed1(-1, 8)).toBe("\u22120.1");
  });
  it("is plain 0.0 when it rounds to nothing", () => {
    expect(signedFixed1(0, 7)).toBe("0.0");
    expect(signedFixed1(-1, 1000)).toBe("0.0");
  });
  it("is null with a zero denominator", () => {
    expect(signedFixed1(3, 0)).toBeNull();
  });
});

describe("monthYear", () => {
  it("gives month and year with a zero-padded month", () => {
    expect(monthYear("2021-07-22")).toBe("07.2021");
    expect(monthYear("2021-10-25")).toBe("10.2021");
  });
  it("rejects a bad date", () => {
    expect(() => monthYear("2021-7-2")).toThrow();
  });
});
