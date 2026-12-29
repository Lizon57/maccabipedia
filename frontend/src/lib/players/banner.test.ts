import { describe, expect, it } from "vitest";
import { addressesOf, HELD, nameOf } from "../pictures.fixtures";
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

  it("asks only for pictures the storage holds, a photo under its season", () => {
    for (const slide of slides) {
      if (slide.photo === null) throw new Error("no photo");
      for (const address of addressesOf(slide.photo)) {
        expect(nameOf(address)).toBe(`players/banner/${slide.key}.jpg`);
        expect(HELD, address).toHaveProperty([nameOf(address)]);
      }
    }
  });
});
