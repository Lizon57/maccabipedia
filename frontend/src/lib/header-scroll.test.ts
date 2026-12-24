import { describe, expect, it } from "vitest";
import { AT_TOP, type HeaderScroll, headerAt } from "./header-scroll";

const follow = (ys: number[], jump = false): HeaderScroll =>
  ys.reduce((state, y) => headerAt(state, y, jump), AT_TOP);

describe("headerAt", () => {
  it("is slim once the reader has left the top, and whole back at it", () => {
    expect(follow([48]).slim).toBe(false);
    expect(follow([49]).slim).toBe(true);
    expect(follow([49, 900, 0]).slim).toBe(false);
  });

  it("turns up only after a real move up, however many small steps it takes", () => {
    expect(follow([900, 870]).up).toBe(false);
    expect(follow([900, 885, 870, 859]).up).toBe(true);
  });

  it("turns down again almost at once", () => {
    expect(follow([900, 700, 705]).up).toBe(true);
    expect(follow([900, 700, 709]).up).toBe(false);
  });

  it("never turns up for a jump, and measures the next turn from where it landed", () => {
    const landed = follow([900, 500, 200], true);
    expect(landed.up).toBe(false);
    expect(headerAt(landed, 170, false).up).toBe(false);
    expect(headerAt(landed, 150, false).up).toBe(true);
  });
});
