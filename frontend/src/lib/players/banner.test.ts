import { describe, expect, it } from "vitest";
import { addressesOf, HELD, nameOf } from "../pictures.fixtures";
import squadPhotos from "../season/squad-photos.json";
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

  it("asks only for its season's squad photo, which the storage holds", () => {
    const squads: Record<string, { file: string; sha1: string }> = squadPhotos;
    for (const slide of slides) {
      if (slide.photo === null) throw new Error("no photo");
      const squad = squads[slide.key];
      for (const address of addressesOf(slide.photo)) {
        expect(nameOf(address)).toBe(`seasons/squads/${squad?.file}`);
        expect(address.split("?v=")[1]).toBe(squad?.sha1.slice(0, 8));
        expect(HELD, address).toHaveProperty([nameOf(address)]);
      }
    }
  });
});
