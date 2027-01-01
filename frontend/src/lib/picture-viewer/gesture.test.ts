import { describe, expect, it } from "vitest";
import {
  type Box,
  FIT,
  type Gesture,
  gesture,
  grownStage,
  hold,
  IDLE,
  keyView,
  maxZoom,
  type PointerInput,
} from "./gesture";

// A 400x200 picture filling a 400x200 stage, of a file three times as wide.
const BOX: Box = {
  stage: { width: 400, height: 200 },
  picture: { width: 400, height: 200 },
  file: 1200,
};

type Step = [PointerInput["type"], number, number, number, number?];

/** The steps `[type, x, y, time, id]` in turn: the last state, and where it went on to. */
function play(
  steps: Step[],
  { mouse = false, from = IDLE }: { mouse?: boolean; from?: Gesture } = {},
) {
  let state = from;
  const went: number[] = [];
  for (const [type, x, y, time, id = 1] of steps) {
    const next = gesture(state, { type, x, y, time, id, mouse }, BOX);
    state = next.state;
    if (next.go !== null) went.push(next.go);
  }
  return { state, view: state.view, went };
}

const zoomed: Gesture = { ...IDLE, view: { scale: 3, x: 0, y: 0 } };

describe("maxZoom", () => {
  it("is the file's own size, at least 2 and at most 4", () => {
    expect(maxZoom(BOX)).toBe(3);
    expect(maxZoom({ ...BOX, file: 400 })).toBe(2);
    expect(maxZoom({ ...BOX, file: 4000 })).toBe(4);
  });
});

describe("grownStage", () => {
  const stage = { width: 390, height: 167 };

  it("leaves the window be for a picture that fills half its stage or more", () => {
    expect(grownStage(stage, { width: 358, height: 135 }, 3)).toBeNull();
    expect(grownStage({ width: 400, height: 200 }, { width: 200, height: 200 }, 2)).toBeNull();
  });

  it("asks only for what a small picture's zoom needs, and nothing unzoomed", () => {
    const tiny = { width: 210, height: 135 };
    expect(grownStage(stage, tiny, 2)).toBe(302);
    expect(grownStage(stage, tiny, 1)).toBeNull();
  });
});

describe("hold", () => {
  it("keeps the edges out of the stage, and a side that fits in the middle", () => {
    expect(hold({ scale: 2, x: 999, y: -999 }, BOX)).toEqual({ scale: 2, x: 200, y: -100 });
    const narrow = { ...BOX, picture: { width: 100, height: 200 } };
    expect(hold({ scale: 2, x: 50, y: 50 }, narrow)).toEqual({ scale: 2, x: 0, y: 50 });
  });
});

describe("a swipe", () => {
  const slow = (x: number): Step[] => [
    ["down", 0, 0, 0],
    ["move", x / 2, 2, 400],
    ["move", x, 4, 900],
    ["up", x, 4, 1000],
  ];

  it("goes on past a quarter of the width: to the right is the next one", () => {
    expect(play(slow(120)).went).toEqual([1]);
    expect(play(slow(-120)).went).toEqual([-1]);
    expect(play(slow(120)).view).toEqual(FIT);
  });

  it("springs back when short and slow, and goes on when fast", () => {
    expect(play(slow(80)).went).toEqual([]);
    expect(play(slow(80)).view).toEqual(FIT);
    expect(
      play([
        ["down", 0, 0, 0],
        ["move", 60, 0, 50],
        ["up", 60, 0, 60],
      ]).went,
    ).toEqual([1]);
  });

  it("follows the finger, and is no swipe when mostly up or down, cancelled or a mouse's", () => {
    expect(play(slow(120).slice(0, 2)).view).toEqual({ scale: 1, x: 60, y: 0 });
    expect(
      play([
        ["down", 0, 0, 0],
        ["move", 20, 60, 100],
        ["move", 200, 60, 200],
        ["up", 200, 60, 210],
      ]).went,
    ).toEqual([]);
    expect(play([...slow(120).slice(0, 3), ["cancel", 120, 4, 950]]).went).toEqual([]);
    expect(play(slow(120), { mouse: true }).went).toEqual([]);
  });

  it("never goes on when zoomed: the finger drags, held at the edges", () => {
    const dragged = play(slow(900), { from: zoomed });
    expect(dragged.went).toEqual([]);
    expect(dragged.view).toEqual({ scale: 3, x: 400, y: 4 });
  });
});

describe("a pinch", () => {
  const pinch: Step[] = [
    ["down", -50, 0, 0],
    ["down", 50, 0, 10, 2],
    ["move", -100, 0, 100],
    ["move", 100, 0, 110, 2],
  ];

  it("zooms by the fingers' spread, up to the most", () => {
    expect(play(pinch).view).toEqual({ scale: 2, x: 0, y: 0 });
    expect(play([...pinch, ["move", 900, 0, 120, 2]]).view.scale).toBe(3);
  });

  it("cancels a swipe, and the finger left over only drags", () => {
    const after = play([
      ["down", -50, 0, 0],
      ["move", -10, 0, 20],
      ["down", 50, 0, 30, 2],
      ["move", -110, 0, 100],
      ["up", 50, 0, 120, 2],
      ["move", -90, 0, 200],
      ["up", -90, 0, 210],
    ]);
    expect(after.went).toEqual([]);
    expect(after.view.scale).toBeGreaterThan(2);
    expect(after.state.fingers).toEqual([]);
  });

  it("let go under 1.05 returns to 1", () => {
    const after = play([
      ["down", -50, 0, 0],
      ["down", 50, 0, 10, 2],
      ["move", 52, 0, 100, 2],
      ["up", 52, 0, 120, 2],
      ["up", -50, 0, 130],
    ]);
    expect(after.view).toEqual(FIT);
    expect(after.went).toEqual([]);
  });
});

describe("a tap", () => {
  const tap = (time: number, x = 100): Step[] => [
    ["down", x, 0, time],
    ["up", x, 0, time + 80],
  ];

  it("zooms at its point on the second one, and back on the next two", () => {
    expect(play(tap(0)).view).toEqual(FIT);
    const twice = play([...tap(0), ...tap(150)]);
    expect(twice.view).toEqual({ scale: 3, x: -200, y: 0 });
    expect(play([...tap(1000), ...tap(1150)], { from: twice.state }).view).toEqual(FIT);
  });

  it("is not a second one when late, far or long", () => {
    expect(play([...tap(0), ...tap(500)]).view).toEqual(FIT);
    expect(play([...tap(0), ...tap(150, 160)]).view).toEqual(FIT);
    expect(play([...tap(0), ["down", 100, 0, 150], ["up", 100, 0, 420]]).view).toEqual(FIT);
  });

  it("needs one click of a mouse, that did not move 4px", () => {
    expect(play(tap(0), { mouse: true }).view.scale).toBe(3);
    const moved: Step[] = [
      ["down", 0, 0, 0],
      ["move", 5, 0, 20],
      ["up", 5, 0, 40],
    ];
    expect(play(moved, { mouse: true }).view).toEqual(FIT);
  });
});

describe("keyView", () => {
  it("zooms by a press and by + - 0", () => {
    expect(keyView(FIT, "toggle", BOX)).toEqual({ scale: 3, x: 0, y: 0 });
    expect(keyView(zoomed.view, "toggle", BOX)).toEqual(FIT);
    expect(keyView(FIT, "+", BOX)).toEqual({ scale: 1.5, x: 0, y: 0 });
    expect(keyView({ scale: 1.5, x: 0, y: 0 }, "-", BOX)).toEqual(FIT);
    expect(keyView(zoomed.view, "0", BOX)).toEqual(FIT);
  });

  it("moves a zoomed picture by the arrows, and leaves them else", () => {
    expect(keyView(zoomed.view, "ArrowLeft", BOX)).toEqual({ scale: 3, x: 80, y: 0 });
    expect(keyView(zoomed.view, "ArrowDown", BOX)).toEqual({ scale: 3, x: 0, y: -80 });
    expect(keyView(FIT, "ArrowLeft", BOX)).toBeNull();
    expect(keyView(FIT, "a", BOX)).toBeNull();
  });
});
