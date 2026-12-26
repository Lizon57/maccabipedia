import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { bannerSlides } from "./banner";
import { row } from "./songs.fixtures";

describe("bannerSlides", () => {
  const rows = [
    row({ season: "2007/08" }),
    row({ season: "2007/08" }),
    row({ season: "2007/08" }),
    row({ season: "1928/29" }),
    row({ season: null }),
  ];
  const slides = bannerSlides(rows);

  it("has three slides, each with a title, a text and a button", () => {
    expect(slides.map((slide) => slide.key)).toEqual(["all", "nostalgia", "argov"]);
    for (const slide of slides) {
      expect(slide.title).not.toBe("");
      expect(slide.text).not.toBe("");
      expect(slide.button).not.toBe("");
    }
  });

  it("counts its numbers from the rows", () => {
    expect(slides[0]?.text).toContain("5 שירים");
    expect(slides[0]?.text).toContain("מעונת 1928/29");
    expect(slides[1]?.text).toContain("בעונת 2007/08 לבדה נולדו 3 שירים");
  });

  it("leaves out the first season when no song has one", () => {
    expect(bannerSlides([row()])[0]?.text).not.toContain("מעונת");
  });

  it("sends each button to a list", () => {
    expect(slides.map((slide) => slide.address)).toEqual([
      { kind: "stands" },
      { season: "2007-08" },
      { q: "זוהר ארגוב" },
    ]);
  });

  it("points every address of a photo, in `src` and `srcSet`, at a file of public/", () => {
    for (const slide of slides) {
      const addresses = [
        slide.photo.src,
        ...slide.photo.srcSet.split(", ").map((part) => part.split(" ")[0]),
      ];
      expect(addresses.length).toBeGreaterThan(1);
      for (const address of addresses) {
        const file = path.join(import.meta.dirname, "..", "..", "..", "public", address ?? "");
        expect(existsSync(file), address).toBe(true);
      }
    }
  });

  it("serves each photo through the picture address, and credits the one that needs it", () => {
    for (const slide of slides) {
      expect(slide.photo.src.startsWith("/songs/banner/")).toBe(true);
      expect(slide.photo.srcSet).toContain("800w");
    }
    expect(slides[1]?.photo.srcSet).not.toContain("1280w"); // the wiki holds it at 800 only
    expect(slides.map((slide) => slide.credit !== null)).toEqual([false, true, false]);
  });
});
