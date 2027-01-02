import { describe, expect, it, vi } from "vitest";
import collectibles from "./collectibles/pictures.json";
import covers from "./library/covers.json";
import { bannerPicture, pictureUrl, profilePicture, squadPicture } from "./pictures";
import { PICTURES } from "./pictures.fixtures";
import { photoOf } from "./player/photos";
import photos from "./player/photos.json";
import { playersSlides } from "./players/banner";
import squadPhotos from "./season/squad-photos.json";
import { SONG_PICTURES, songPicture } from "./song/pictures";
import { bannerSlides } from "./songs/banner";
import { stillOf } from "./songs/stills";
import held from "./songs/stills.json";
import { branchPhoto } from "./titles/model";

describe("pictureUrl", () => {
  it("is the name at the address of the pictures, with or without its last slash", () => {
    expect(pictureUrl("songs/stills/abc.jpg")).toBe(`${PICTURES}/songs/stills/abc.jpg`);
    vi.stubEnv("PICTURES_URL", `${PICTURES}/`);
    expect(pictureUrl("a.jpg")).toBe(`${PICTURES}/a.jpg`);
  });
});

describe("a synced picture", () => {
  it("carries the start of its sha1, a wide player photo cut round the face", () => {
    const sha1 = "0123456789abcdef";
    expect(profilePicture("a.jpg", sha1, false)).toBe(
      `${PICTURES}/w320/players/profiles/a.jpg?v=01234567`,
    );
    expect(profilePicture("a.jpg", sha1, true)).toBe(
      `${PICTURES}/face320/players/profiles/a.jpg?v=01234567`,
    );
    expect(bannerPicture("seasons/squads/a.jpg", 900, sha1)?.srcSet).toBe(
      `${PICTURES}/w800/seasons/squads/a.jpg?v=01234567 800w, ${PICTURES}/seasons/squads/a.jpg?v=01234567 900w`,
    );
  });
});

describe("bannerPicture", () => {
  it("asks for each of our widths of a photo stored wider, and gives the widest as `src`", () => {
    expect(bannerPicture("x/banner/a.jpg")).toEqual({
      src: `${PICTURES}/w1280/x/banner/a.jpg`,
      srcSet: [800, 1080, 1280]
        .map((width) => `${PICTURES}/w${width}/x/banner/a.jpg ${width}w`)
        .join(", "),
    });
  });

  it("takes the stored picture itself for a width as wide as it or wider", () => {
    expect(bannerPicture("x/banner/a.webp", 1280)?.srcSet).toBe(
      `${PICTURES}/w800/x/banner/a.webp 800w, ${PICTURES}/w1080/x/banner/a.webp 1080w, ${PICTURES}/x/banner/a.webp 1280w`,
    );
    for (const width of [800, 740]) {
      expect(bannerPicture("x/banner/a.webp", width)).toEqual({
        src: `${PICTURES}/x/banner/a.webp`,
        srcSet: `${PICTURES}/x/banner/a.webp ${width}w`,
      });
    }
  });
});

describe("with no address of the pictures", () => {
  it("gives no picture anywhere, so each block draws what it draws for one we do not hold", () => {
    vi.stubEnv("PICTURES_URL", "");
    expect(pictureUrl("a.jpg")).toBeNull();
    expect(bannerPicture("x/banner/a.jpg")).toBeNull();
    expect(profilePicture("a.jpg", "01234567", true)).toBeNull();
    expect(squadPicture("a.jpg", "01234567")).toBeNull();
    expect(stillOf(held[0] ?? null)).toBeNull(); // the clef
    expect(photoOf(13458)).toBeNull(); // the number box
    expect(songPicture(Object.keys(SONG_PICTURES)[0] ?? null)).toBeNull(); // the CD's text
    // the blue band of the three portals
    expect(playersSlides().map((slide) => slide.photo)).toEqual(Array(5).fill(null));
    expect(bannerSlides([]).map((slide) => slide.photo)).toEqual(Array(3).fill(null));
    expect(branchPhoto("football")).toBeNull();
  });
});

describe("the picture lists", () => {
  it("hold only the fields their reader knows, so none is added without one", () => {
    // `wiki` has no reader: it is the record of the source.
    const lists: [string, object, string[]][] = [
      ["players", photos, ["file", "wiki", "sha1", "wide", "position"]],
      ["squads", squadPhotos, ["file", "wiki", "sha1"]],
      ["collectibles", collectibles, ["file", "width", "height"]],
      ["library", covers, ["file", "width", "height"]],
    ];
    for (const [name, list, known] of lists) {
      const keys = new Set(Object.values(list).flatMap((entry) => Object.keys(entry)));
      expect(
        [...keys].filter((key) => !known.includes(key)),
        name,
      ).toEqual([]);
    }
  });
});
