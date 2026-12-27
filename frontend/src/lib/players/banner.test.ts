import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { playersSlides } from "./banner";

describe("playersSlides", () => {
  const slides = playersSlides();

  it("has five slides, each leading to its season", () => {
    expect(slides.map((slide) => slide.href)).toEqual([
      "/football/seasons/2024-25",
      "/football/seasons/1976-77",
      "/basketball/seasons/1976-77",
      "/basketball/seasons/2003-04",
      "/volleyball/seasons/2025-26",
    ]);
  });

  it("points every address of a photo at a file of public/", () => {
    for (const slide of slides) {
      for (const address of slide.photo.srcSet.split(", ").map((part) => part.split(" ")[0])) {
        const file = path.join(import.meta.dirname, "../../../public", address as string);
        expect(existsSync(file), address).toBe(true);
      }
    }
  });
});
