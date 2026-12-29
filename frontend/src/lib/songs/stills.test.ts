import { describe, expect, it } from "vitest";
import { HELD, PICTURES } from "../pictures.fixtures";
import same from "./same-stills.json";
import { stillOf } from "./stills";
import held from "./stills.json";

describe("the stills we hold", () => {
  it("are all in the storage, in the order of their IDs", () => {
    expect(held.length).toBeGreaterThan(0);
    expect(held).toEqual([...held].sort());
    for (const id of held) expect(HELD).toHaveProperty([`songs/stills/${id}.jpg`]);
  });

  it("are one file for videos that share a picture, and none for a picture not shown", () => {
    for (const [id, kept] of Object.entries(same)) {
      expect(held).not.toContain(id);
      if (kept !== null) expect(held).toContain(kept);
      expect(stillOf(id)).toBe(kept === null ? null : `${PICTURES}/songs/stills/${kept}.jpg`);
    }
  });

  it("give an address only for an ID we hold", () => {
    const [id] = held;
    expect(id).toBeDefined();
    expect(stillOf(id ?? null)).toBe(`${PICTURES}/songs/stills/${id}.jpg`);
    expect(stillOf("zzzzzzzzzzz")).toBeNull();
    expect(stillOf(null)).toBeNull();
  });
});
