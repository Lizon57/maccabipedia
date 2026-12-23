import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Unavailable } from "./unavailable";

describe("Unavailable", () => {
  const out = renderToStaticMarkup(createElement(Unavailable, {}));

  it("has the Hebrew heading, the sentence and a script-free retry link to the same address", () => {
    expect(out).toContain("העמוד לא זמין כרגע</h1>");
    expect(out).toContain("יש תקלה זמנית באתר. נסו שוב בעוד כמה דקות.");
    expect(out).toMatch(/<a [^>]*href=""[^>]*>לנסות שוב<\/a>/);
    expect(out).not.toContain("<script");
  });

  it("shows the developer's note only when given one", () => {
    expect(renderToStaticMarkup(createElement(Unavailable, { note: "סיבה" }))).toContain("סיבה");
    expect(out).not.toContain("מצב פיתוח");
  });
});
