import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdjacentCard } from "./adjacent-card";

describe("AdjacentCard on a phone", () => {
  it("writes no dot: the CSS draws it, only beside the name", () => {
    const item = {
      href: "/volleyball/games/1",
      heroMeta: null,
      heroTitle: "הפועל",
      rowTitle: "הפועל",
      rowMeta: "01.02.2024",
    };
    const out = renderToStaticMarkup(
      createElement(AdjacentCard, { variant: "row", direction: "next", word: "הבא", item }),
    );
    expect(out).toMatch(/<\/span> <span class="[^"]*date[^"]*">01\.02\.2024<\/span>/);
  });
});
