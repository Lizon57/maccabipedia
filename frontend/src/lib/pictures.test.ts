import { describe, expect, it } from "vitest";
import { pictureSet, pictureUrl, playerPhotoUrl, titlesPhotoUrl } from "./pictures";

describe("pictureUrl", () => {
  it("is the one place that says where our pictures are", () => {
    expect(pictureUrl("stills/abc.jpg")).toBe("/songs/stills/abc.jpg");
    expect(pictureUrl("banner/a.jpg")).toBe("/songs/banner/a.jpg");
    expect(playerPhotoUrl("13458.webp")).toBe("/players/photos/13458.webp");
    expect(titlesPhotoUrl("football-800.webp")).toBe("/titles/banner/football-800.webp");
  });
});

describe("pictureSet", () => {
  it("lists every width held, and gives the widest as `src`", () => {
    expect(pictureSet(titlesPhotoUrl, "football", [800, 1280])).toEqual({
      src: "/titles/banner/football-1280.webp",
      srcSet: "/titles/banner/football-800.webp 800w, /titles/banner/football-1280.webp 1280w",
    });
  });
});
