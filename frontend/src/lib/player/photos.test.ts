import { describe, expect, it } from "vitest";
import { HELD, PICTURES } from "../pictures.fixtures";
import { photoOf } from "./photos";
import photos from "./photos.json";

const entries = Object.entries(photos as Record<string, { file: string }>);

describe("photoOf", () => {
  it("gives the address and the position of a listed player", () => {
    expect(photoOf(12526)).toEqual({
      src: `${PICTURES}/players/photos/12526.webp`,
      position: "54% 10%",
    });
  });

  it("uses the top-centre position when the list gives none", () => {
    expect(photoOf(13458)).toEqual({
      src: `${PICTURES}/players/photos/13458.webp`,
      position: "50% 0%",
    });
  });

  it("gives null for a player with no photo", () => {
    expect(photoOf(12481)).toBeNull();
    expect(photoOf(7)).toBeNull();
  });
});

describe("the photo list and the storage", () => {
  it("lists only photos the storage holds, each at most 40 KB", () => {
    for (const [, { file }] of entries) {
      const bytes = HELD[`players/photos/${file}`];
      expect(bytes, file).toBeDefined();
      expect(bytes).toBeLessThanOrEqual(40 * 1024);
    }
  });

  it("keeps every listed ID over 700, so no sample player (IDs far below) gets a real face", () => {
    for (const [id] of entries) expect(Number(id)).toBeGreaterThan(700);
  });
});
