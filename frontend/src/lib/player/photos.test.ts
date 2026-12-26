import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { photoOf } from "./photos";
import photos from "./photos.json";

const FOLDER = join(process.cwd(), "public", "players", "photos");
const entries = Object.entries(photos as Record<string, { file: string }>);

describe("photoOf", () => {
  it("gives the address and the position of a listed player", () => {
    expect(photoOf(12526)).toEqual({ src: "/players/photos/12526.webp", position: "54% 10%" });
  });

  it("uses the top-centre position when the list gives none", () => {
    expect(photoOf(13458)).toEqual({ src: "/players/photos/13458.webp", position: "50% 0%" });
  });

  it("gives null for a player with no photo", () => {
    expect(photoOf(12481)).toBeNull();
    expect(photoOf(7)).toBeNull();
  });
});

describe("the photo list and the folder", () => {
  it("lists every file of the folder, and every listed file exists, at most 40 KB", () => {
    const listed = entries.map(([, entry]) => entry.file).sort();
    expect(readdirSync(FOLDER).sort()).toEqual(listed);
    for (const file of listed) {
      expect(statSync(join(FOLDER, file)).size).toBeLessThanOrEqual(40 * 1024);
    }
  });

  it("keeps every listed ID over 700, so no sample player (IDs far below) gets a real face", () => {
    for (const [id] of entries) expect(Number(id)).toBeGreaterThan(700);
  });
});
