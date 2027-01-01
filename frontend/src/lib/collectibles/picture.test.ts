import { describe, expect, it, vi } from "vitest";
import { HELD, nameOf, PICTURES } from "../pictures.fixtures";
import list from "./pictures.json";

const WIDE = { file: "1-0123abcd.jpg", width: 1600, height: 901 };
const NARROW = { file: "2-0123abcd.png", width: 640, height: 370 };

/** The module over this list. */
async function over(stored: object) {
  vi.resetModules();
  vi.doMock("./pictures.json", () => ({ default: stored }));
  const { collectiblePicture } = await import("./picture");
  vi.doUnmock("./pictures.json");
  return collectiblePicture;
}

describe("collectiblePicture", () => {
  it("gives the large picture and the small copy, its height counted from the large one's", async () => {
    const picture = await over({ 1: WIDE });
    expect(picture(1)).toEqual({
      small: { src: `${PICTURES}/collectibles/small/${WIDE.file}`, width: 640, height: 360 },
      large: { src: `${PICTURES}/collectibles/${WIDE.file}`, width: 1600, height: 901 },
    });
  });

  it("gives a picture no wider than 640 as both", async () => {
    const picture = await over({ 2: NARROW });
    const large = { src: `${PICTURES}/collectibles/${NARROW.file}`, width: 640, height: 370 };
    expect(picture(2)).toEqual({ small: large, large });
  });

  it("is null for a picture we do not hold, and with no address of pictures", async () => {
    const picture = await over({ 1: WIDE });
    expect(picture(3)).toBeNull();
    vi.stubEnv("PICTURES_URL", "");
    expect(picture(1)).toBeNull();
  });

  it("asks the storage only for files it holds, for every entry of the list", async () => {
    const picture = await over(list);
    const lacking = Object.keys(list).flatMap((id) => {
      const found = picture(Number(id));
      return [found?.small.src, found?.large.src].filter((src) => !HELD[nameOf(src ?? "")]);
    });
    expect(lacking).toEqual([]);
  });
});
