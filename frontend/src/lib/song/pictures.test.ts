import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SONG_PICTURES, songPicture } from "./pictures";

describe("songPicture", () => {
  const [name] = Object.keys(SONG_PICTURES);

  it("finds a picture by its wiki file name, with or without the prefix and underscores", () => {
    expect(name).toBeDefined();
    const wanted = songPicture(name ?? null);
    expect(wanted).not.toBeNull();
    expect(songPicture(`קובץ:${(name ?? "").replaceAll(" ", "_")}`)).toBe(wanted);
  });

  it("leaves out a picture we do not hold", () => {
    expect(songPicture("תמונה אחרת.jpg")).toBeNull();
    expect(songPicture(null)).toBeNull();
  });
});

describe("SONG_PICTURES", () => {
  it("points every picture at a file of public/", () => {
    for (const picture of Object.values(SONG_PICTURES)) {
      expect(
        existsSync(path.join(import.meta.dirname, "..", "..", "..", "public", picture.src)),
      ).toBe(true);
    }
  });
});
