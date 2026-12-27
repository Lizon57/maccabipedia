import { describe, expect, it } from "vitest";
import { pictureUrl, playerPhotoUrl, titlesPhotoUrl } from "./pictures";

describe("pictureUrl", () => {
  it("is the one place that says where our pictures are", () => {
    expect(pictureUrl("stills/abc.jpg")).toBe("/songs/stills/abc.jpg");
    expect(pictureUrl("banner/a.jpg")).toBe("/songs/banner/a.jpg");
    expect(playerPhotoUrl("13458.webp")).toBe("/players/photos/13458.webp");
    expect(titlesPhotoUrl("football-800.webp")).toBe("/titles/banner/football-800.webp");
  });
});
