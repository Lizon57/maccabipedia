import { describe, expect, it } from "vitest";
import {
  holdReleased,
  landingOf,
  markedEntry,
  markLine,
  type Place,
  partOf,
  type TocPart,
} from "./page-toc";

const at = (...tops: (number | null)[]): Place[] => tops.map((top, i) => ({ id: `e${i}`, top }));

describe("markedEntry", () => {
  it("marks the first at the page's top, before any heading has passed", () => {
    expect(markedEntry(at(400, 900, 1500), 800, false)).toBe("e0");
  });

  it("marks the last heading above the mark line", () => {
    expect(markedEntry(at(-900, -200, 150, 700), 800, false)).toBe("e2");
    expect(markedEntry(at(-900, -200, 150, 700), 400, false)).toBe("e1");
  });

  it("uses at least 120px, and a quarter of a tall window", () => {
    expect(markLine(300)).toBe(120);
    expect(markLine(1200)).toBe(300);
    expect(markedEntry(at(-50, 119, 121), 300, false)).toBe("e1");
    expect(markedEntry(at(-50, 119, 121), 300, false)).not.toBe("e2");
  });

  it("marks the last place at the page's end, though its heading is low", () => {
    expect(markedEntry(at(-900, -300, 600), 800, true)).toBe("e2");
  });

  it("skips a place that is not on the page: a tab that is not open", () => {
    // Three games tabs share one landing; only the open one has a top.
    expect(markedEntry(at(-500, null, 100, null), 800, false)).toBe("e2");
    expect(markedEntry(at(-500, null, null, null), 800, true)).toBe("e0");
    expect(markedEntry(at(-500, null, 60, null), 800, true)).toBe("e2");
  });

  it("marks nothing when no place is on the page", () => {
    expect(markedEntry([], 800, false)).toBeNull();
    expect(markedEntry(at(null, null), 800, true)).toBeNull();
  });
});

describe("holdReleased", () => {
  it("lets go at once on a wheel or touch move", () => {
    expect(holdReleased(0, true)).toBe(true);
  });

  it("keeps the mark while the jump's own scrolling goes on, and lets go after 150ms of rest", () => {
    expect(holdReleased(16, false)).toBe(false);
    expect(holdReleased(149, false)).toBe(false);
    expect(holdReleased(150, false)).toBe(true);
  });
});

describe("parts and landings", () => {
  const parts: TocPart[] = [
    { id: "a", label: "א", short: "א", entries: [{ id: "a1", label: "א1", count: null }] },
    {
      id: "b",
      label: "ב",
      short: "ב",
      entries: [{ id: "b-cup", label: "ב1", count: null, landing: "b-head" }],
    },
  ];

  it("finds an entry's part", () => {
    expect(partOf(parts, "b-cup")?.id).toBe("b");
    expect(partOf(parts, "zzz")).toBeNull();
    expect(partOf(parts, null)).toBeNull();
  });

  it("scrolls to the landing when there is one, else to the entry's own id", () => {
    expect(landingOf(parts[1]?.entries[0] as never)).toBe("b-head");
    expect(landingOf(parts[0]?.entries[0] as never)).toBe("a1");
  });
});
