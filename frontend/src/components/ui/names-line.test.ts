import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { NamesLine } from "./names-line";

it("is a list, each name an item of its own, that reads as one line", () => {
  const out = renderToStaticMarkup(
    createElement(NamesLine, {
      label: "על הספסל",
      items: [
        { name: "ישראלי", href: "/players/1", number: 0 },
        { name: "כהן", href: "/players/2", after: "(שוער)" },
        { name: "לוי", href: null },
      ],
    }),
  );
  expect(out.match(/<li/g)).toHaveLength(3);
  // The note is a box of its own too: beside a linked name, loose words make a sentence of it.
  expect(out).toMatch(/כהן<\/a><\/span> <span>\(שוער\),<\/span><\/li>/);
  expect(out.replace(/<[^>]+>/g, "")).toBe("על הספסל: 0 ישראלי, כהן (שוער), לוי");
});
