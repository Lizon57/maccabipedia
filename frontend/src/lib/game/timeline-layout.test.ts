import { describe, expect, it } from "vitest";
import { layoutLane, MARK_CLEAR, markWidth, solveStretch } from "./timeline-layout";

const card = markWidth(["yellow-card"]);

describe("solveStretch", () => {
  it("keeps a lone mark at its minute", () => {
    expect(solveStretch([{ order: 10, want: 100, width: card }], 0, 800)).toEqual({
      xs: [100],
      tight: false,
    });
  });

  it("pushes neighbours apart by the spacing, in order, around their minute", () => {
    const { xs, tight } = solveStretch(
      [
        { order: 10, want: 100, width: card },
        { order: 11, want: 101, width: card },
      ],
      0,
      800,
    );
    expect(tight).toBe(false);
    expect((xs[1] as number) - (xs[0] as number)).toBeCloseTo(card + MARK_CLEAR);
    expect(((xs[0] as number) + (xs[1] as number)) / 2).toBeCloseTo(100.5);
  });

  it("stays inside the stretch", () => {
    const { xs } = solveStretch([{ order: 1, want: -50, width: card }], 10, 100);
    expect(xs[0]).toBeCloseTo(10 + card / 2);
  });

  it("spreads evenly, in order, and says so, when the stretch is too narrow", () => {
    const items = [1, 2, 3].map((order) => ({ order, want: 50, width: card }));
    const { xs, tight } = solveStretch(items, 40, 70);
    expect(tight).toBe(true);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(40);
      expect(x).toBeLessThanOrEqual(70);
    }
  });
});

describe("layoutLane", () => {
  const walls = [{ order: 45.5, x: 400, half: MARK_CLEAR }];

  it("keeps each mark on its minute's side of a wall", () => {
    const [a, b] = layoutLane(
      [
        { order: 45, want: 400, width: card },
        { order: 46, want: 400, width: card },
      ],
      walls,
      0,
      800,
    );
    expect(a?.x).toBeLessThan(400);
    expect(b?.x).toBeGreaterThan(400);
  });

  it("puts a mark of a goal's minute on the side that has room", () => {
    const stems = [
      { order: 55, x: 400, half: 4 },
      { order: 58, x: 426, half: 4 },
    ];
    const [tied, other] = layoutLane(
      [
        { order: 55, want: 400, width: markWidth(["sub-swap"]) },
        { order: 56, want: 410, width: card },
      ],
      stems,
      0,
      800,
    );
    expect(other?.x).toBeGreaterThan(400);
    expect(tied?.x).toBeLessThan(400);
  });
});
