import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import same from "./same-stills.json";
import { stillOf } from "./stills";
import held from "./stills.json";

const FOLDER = path.join(import.meta.dirname, "..", "..", "..", "public", "songs", "stills");

describe("the stills we hold", () => {
  it("are the list and the folder, the same IDs", () => {
    const files = readdirSync(FOLDER)
      .filter((file) => file.endsWith(".jpg"))
      .map((file) => file.slice(0, -4))
      .sort();
    expect(files.length).toBeGreaterThan(0);
    expect(held).toEqual(files);
  });

  it("are one file for videos that share a picture, and none for a picture not shown", () => {
    for (const [id, kept] of Object.entries(same)) {
      expect(held).not.toContain(id);
      if (kept !== null) expect(held).toContain(kept);
      expect(stillOf(id)).toBe(kept === null ? null : `/songs/stills/${kept}.jpg`);
    }
  });

  it("give an address only for an ID we hold", () => {
    const [id] = held;
    expect(id).toBeDefined();
    expect(stillOf(id ?? null)).toBe(`/songs/stills/${id}.jpg`);
    expect(stillOf("zzzzzzzzzzz")).toBeNull();
    expect(stillOf(null)).toBeNull();
  });
});
