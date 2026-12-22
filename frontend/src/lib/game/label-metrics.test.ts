import { describe, expect, it } from "vitest";
import { labelWidth } from "./label-metrics";

// Real widths measured in the browser (Assistant): the derby label "קניקובסקי 50′ 2:1" is a
// 15px bold name, a minute and a 13px chip, in a 1px border with 10px padding, a 16px ball and
// 8px gaps. The estimate must never be below the real width.
describe("labelWidth", () => {
  it("covers the measured parts", () => {
    // minute "120′" 25.5px, chip "12:12" 31px + 12px padding, " (עצמי)" 40.7px.
    const shape = { nameLength: 0, suffix: null, minuteDigits: 3, chipDigits: 4 } as const;
    const frame = 2 + 20 + 16 + 8 + 8;
    expect(labelWidth(shape) - frame - 8).toBeGreaterThanOrEqual(25.5 + 8 + 31 + 12);
    expect(labelWidth({ ...shape, suffix: "own_goal" }) - labelWidth(shape)).toBeGreaterThanOrEqual(
      40.7,
    );
    expect(labelWidth({ ...shape, suffix: "penalty" }) - labelWidth(shape)).toBeGreaterThanOrEqual(
      39.8,
    );
  });

  it("is at least the widest measured surname, and grows with every part", () => {
    // "לא-ידוע2-אולבורג": 17 characters, 105.3px.
    const widest = labelWidth({ nameLength: 17, suffix: null, minuteDigits: 1, chipDigits: null });
    expect(widest).toBeGreaterThanOrEqual(105.3 + 54 + 10.5);
    const base = { nameLength: 8, suffix: null, minuteDigits: 2, chipDigits: null } as const;
    expect(labelWidth({ ...base, nameLength: 9 })).toBeGreaterThan(labelWidth(base));
    expect(labelWidth({ ...base, minuteDigits: 3 })).toBeGreaterThan(labelWidth(base));
    expect(labelWidth({ ...base, chipDigits: 2 })).toBeGreaterThan(labelWidth(base));
    expect(labelWidth({ ...base, suffix: "own_goal" })).toBeGreaterThan(labelWidth(base));
  });
});
