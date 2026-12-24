import { describe, expect, it } from "vitest";
import { type Box, CARD_EDGE, CARD_GAP, inGameOrder, placeCard } from "./timeline-place";

const box = (left: number, top: number, width: number, height: number): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

// The strip's visible box: 400px wide, 120px high, at (100, 50).
const view = box(100, 50, 400, 120);

describe("placeCard, sideways", () => {
  const event = box(300, 90, 0, 20);
  it("leaves a card that fits", () => {
    expect(placeCard({ card: box(250, 116, 100, 40), event, view, side: "maccabi" }).x).toBe(0);
  });
  it("moves a card back from the end edge, keeping the edge gap", () => {
    // right = 530, the box ends at 500, minus 8: moves 38 back
    expect(placeCard({ card: box(430, 116, 100, 40), event, view, side: "maccabi" }).x).toBe(-38);
  });
  it("moves a card in from the start edge", () => {
    expect(placeCard({ card: box(90, 116, 100, 40), event, view, side: "maccabi" }).x).toBe(18);
  });
  it("lets the start edge win when the card is wider than the box", () => {
    expect(placeCard({ card: box(80, 116, 500, 40), event, view, side: "maccabi" }).x).toBe(28);
  });
});

describe("placeCard, up and down", () => {
  const event = box(300, 90, 0, 20); // y 90 to 110
  it("opens down for Maccabi and up for the opponent where both have room", () => {
    // Height 40: down is top 116, up is top 44, which is above the box: the opponent flips.
    const down = placeCard({ card: box(250, 116, 100, 40), event, view, side: "maccabi" });
    expect(down.y).toBe(0);
    const up = placeCard({ card: box(250, 44, 100, 40), event, view, side: "opponent" });
    expect(up.y).toBe(72); // 116 - 44: it opens down, on the side with room
  });
  it("keeps the opponent's card up when it fits", () => {
    const low = box(300, 130, 0, 20); // y 130 to 150
    // up: top = 130 - 6 - 40 = 84, inside (58 to 122)
    expect(placeCard({ card: box(250, 84, 100, 40), event: low, view, side: "opponent" }).y).toBe(
      0,
    );
  });
  it("flips Maccabi's card up where it is cut at the bottom", () => {
    const low = box(300, 120, 0, 20); // down: top 146, bottom 186, past 170 - 8
    const { y } = placeCard({ card: box(250, 146, 100, 40), event: low, view, side: "maccabi" });
    expect(120 - CARD_GAP - 40).toBe(74);
    expect(y).toBe(74 - 146);
  });
  it("pushes a card into the box where neither side has room", () => {
    // Height 100 in a box 120 high: top may only be 58 (the top gap) to 62.
    const tall = box(250, 116, 100, 100);
    const { y } = placeCard({ card: tall, event, view, side: "maccabi" });
    expect(tall.top + y).toBe(62);
    expect(tall.top + y).toBeGreaterThanOrEqual(view.top + CARD_EDGE);
  });
  it("puts the card whole inside the box whatever the event", () => {
    for (let top = 40; top <= 180; top += 7) {
      for (const side of ["maccabi", "opponent"] as const) {
        const card = box(250, top, 100, 50);
        const ev = box(300, top - 20, 0, 20);
        const { x, y } = placeCard({ card, event: ev, view, side });
        expect(card.top + y).toBeGreaterThanOrEqual(view.top + CARD_EDGE);
        expect(card.top + y + 50).toBeLessThanOrEqual(view.bottom - CARD_EDGE);
        expect(card.left + x).toBeGreaterThanOrEqual(view.left + CARD_EDGE);
      }
    }
  });
});

describe("inGameOrder", () => {
  const e = (zone: boolean, order: number, at: number) => ({ zone, order, at });
  it("puts known minutes first, by minute, then the unknown ones, then by place drawn", () => {
    const list = [e(true, 1, 90), e(false, 45, 30), e(false, 44, 31), e(false, 44, 29)];
    expect([...list].sort(inGameOrder)).toEqual([
      e(false, 44, 29),
      e(false, 44, 31),
      e(false, 45, 30),
      e(true, 1, 90),
    ]);
  });
});
