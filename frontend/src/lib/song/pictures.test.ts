import { describe, expect, it } from "vitest";
import { HELD } from "../pictures.fixtures";
import { SONG_PICTURES, songPicture } from "./pictures";

describe("songPicture", () => {
  const [name] = Object.keys(SONG_PICTURES);

  it("finds a picture by its wiki file name, with or without the prefix and underscores", () => {
    expect(name).toBeDefined();
    const wanted = songPicture(name ?? null);
    expect(wanted).not.toBeNull();
    expect(songPicture(`קובץ:${(name ?? "").replaceAll(" ", "_")}`)).toEqual(wanted);
  });

  it("leaves out a picture we do not hold", () => {
    expect(songPicture("תמונה אחרת.jpg")).toBeNull();
    expect(songPicture(null)).toBeNull();
  });
});

describe("SONG_PICTURES", () => {
  it("names only pictures the storage holds", () => {
    for (const picture of Object.values(SONG_PICTURES)) {
      expect(HELD).toHaveProperty([picture.name]);
    }
  });
});
