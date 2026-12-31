import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdjacentCard } from "./adjacent-card";

describe("AdjacentCard", () => {
  const card = (meta: string | null) =>
    renderToStaticMarkup(
      createElement(AdjacentCard, {
        variant: "row",
        direction: "next",
        word: "הבא",
        item: { href: "/volleyball/games/1", meta, heroTitle: "הפועל", rowTitle: "הפועל" },
      }),
    );

  it("with a date shows the date alone, and still says the direction to a screen reader", () => {
    expect(card("01.02.2024")).toContain('<span class="sr-only">הבא </span>01.02.2024');
  });

  it("with no date shows the word", () => {
    expect(card(null)).toContain(">הבא<");
  });
});
