import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Unavailable } from "./unavailable";

describe("Unavailable", () => {
  const out = renderToStaticMarkup(createElement(Unavailable, {}));

  it("has the Hebrew heading, the sentence, a script-free retry link to the same address and a way home", () => {
    expect(out).toContain("העמוד לא נטען</h1>");
    expect(out).toContain("משהו השתבש בדרך. אפשר לנסות שוב עכשיו או בעוד כמה דקות.");
    expect(out).toMatch(/<a [^>]*href=""[^>]*>נסו שוב<\/a>/);
    expect(out).toMatch(/<a [^>]*href="\/"[^>]*>לעמוד הראשי<\/a>/);
    expect(out).not.toContain("<script");
  });

  it("shows the developer's note only when given one", () => {
    expect(renderToStaticMarkup(createElement(Unavailable, { note: "סיבה" }))).toContain("סיבה");
    expect(out).not.toContain("מצב פיתוח");
  });
});
