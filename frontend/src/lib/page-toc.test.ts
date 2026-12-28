import { describe, expect, it } from "vitest";
import {
  atPageEnd,
  holdReleased,
  landingOf,
  markedEntry,
  markLine,
  type Place,
  partOf,
  placesOf,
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

  it("marks the first of two sections that stand side by side", () => {
    expect(markedEntry(at(-900, 100, 100, 700), 800, false)).toBe("e1");
  });

  it("marks nothing when no place is on the page", () => {
    expect(markedEntry([], 800, false)).toBeNull();
    expect(markedEntry(at(null, null), 800, true)).toBeNull();
  });
});

describe("placesOf", () => {
  const parts: TocPart[] = [
    {
      id: "a",
      label: "א",
      short: "א",
      entries: [
        { id: "a1", label: "א1", count: null },
        { id: "a2", label: "א2", count: null },
      ],
    },
    {
      id: "b",
      label: "ב",
      short: "ב",
      entries: [{ id: "b-cup", label: "ב1", count: null, landing: "b-head" }],
    },
    { id: "c", label: "ג", short: "ג", entries: [] },
  ];
  const ids = (closed?: string[]) =>
    placesOf(parts, closed === undefined ? undefined : new Set(closed)).map((p) => p.id);

  it("lists every entry, and a part with none as itself, when all is open", () => {
    expect(ids()).toEqual(["a1", "a2", "b-cup", "c"]);
    expect(ids([])).toEqual(["a1", "a2", "b-cup", "c"]);
  });

  it("makes a closed part one place, itself, in its page position", () => {
    expect(ids(["a"])).toEqual(["a", "b-cup", "c"]);
    expect(ids(["b"])).toEqual(["a1", "a2", "b", "c"]);
    expect(ids(["a", "b"])).toEqual(["a", "b", "c"]);
  });

  it("gives the closed part's place its label and no count", () => {
    expect(placesOf(parts, new Set(["a"]))[0]).toEqual({ id: "a", label: "א", count: null });
  });

  it("keeps a part with no entries as itself, closed or not", () => {
    expect(ids(["c"])).toEqual(["a1", "a2", "b-cup", "c"]);
  });

  it("marks the closed part, not an entry inside it", () => {
    const tops: Record<string, number> = { a: -50, a1: -50, a2: 20, "b-cup": 400, c: 900 };
    const placed = (closed?: string[]) =>
      placesOf(parts, closed === undefined ? undefined : new Set(closed)).map((p) => ({
        id: p.id,
        top: tops[p.id] ?? null,
      }));
    // Open: the second entry of "a" is the last one above the mark line (200px at 800px high).
    expect(markedEntry(placed(), 800, false)).toBe("a2");
    // Closed: its bar is one place, at the same top, and it is the one marked.
    expect(markedEntry(placed(["a"]), 800, false)).toBe("a");
  });
});

describe("atPageEnd", () => {
  it("is true when the window's bottom reaches the page's bottom", () => {
    expect(atPageEnd(800, 1200, 2000)).toBe(true);
    expect(atPageEnd(800, 1199, 2000)).toBe(true);
    expect(atPageEnd(800, 1000, 2000)).toBe(false);
  });

  it("needs a scroll: a page that fits the window is at its top, not its end", () => {
    expect(atPageEnd(1200, 0, 900)).toBe(false);
    expect(atPageEnd(800, 0, 800)).toBe(false);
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

  it("finds a part by its own id too (a closed part is its own place)", () => {
    expect(partOf(parts, "a")?.id).toBe("a");
    expect(partOf(parts, "b")?.id).toBe("b");
  });

  it("scrolls to the landing when there is one, else to the entry's own id", () => {
    expect(landingOf(parts[1]?.entries[0] as never)).toBe("b-head");
    expect(landingOf(parts[0]?.entries[0] as never)).toBe("a1");
  });
});
