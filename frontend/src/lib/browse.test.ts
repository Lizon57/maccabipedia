import { describe, expect, it } from "vitest";
import { moreOf } from "./browse";

const matches = Array.from({ length: 70 }, (_, at) => at);
const more = (show: number) =>
  moreOf(
    matches,
    show,
    (next) => `?show=${next}`,
    (match) => `tile-${match}`,
  );

describe("moreOf: twenty tiles, then forty more (T183)", () => {
  it("names what is left, the next address and the tile the focus goes to", () => {
    expect(more(20)).toEqual({ left: 50, href: "?show=60", focusId: "tile-20" });
    expect(more(60)).toEqual({ left: 10, href: "?show=100", focusId: "tile-60" });
  });

  it("is null when all are shown, or none", () => {
    expect(more(70)).toBeNull();
    expect(more(100)).toBeNull();
    expect(moreOf([], 20, String, String)).toBeNull();
  });
});
