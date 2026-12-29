import { describe, expect, it } from "vitest";
import { HELD, PICTURES } from "../pictures.fixtures";
import { photoOf } from "./photos";
import photos from "./photos.json";

// `send` rewrites the list, so a test names its entries from the list and not by hand.
const entries = Object.entries(
  photos as Record<string, { file: string; sha1: string; wide: boolean; position?: string }>,
);

describe("photoOf", () => {
  it("gives each listed player its address and its position", () => {
    for (const [id, { file, sha1, wide, position }] of entries) {
      const size = wide ? "face320" : "w320";
      expect(photoOf(Number(id)), id).toEqual({
        src: `${PICTURES}/${size}/players/profiles/${file}?v=${sha1.slice(0, 8)}`,
        position: position ?? "50% 0%",
      });
    }
  });

  it("gives null for a player with no photo", () => {
    expect(photoOf(7)).toBeNull();
  });
});

describe("the photo list and the storage", () => {
  it("lists only photos the storage holds", () => {
    for (const [, { file }] of entries) {
      expect(HELD[`players/profiles/${file}`], file).toBeDefined();
    }
  });

  it("keeps every listed ID over 700, so no sample player (IDs far below) gets a real face", () => {
    for (const [id] of entries) expect(Number(id)).toBeGreaterThan(700);
  });
});
