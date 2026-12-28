import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NameLink } from "./name-link";

const html = (href: string | null) =>
  renderToStaticMarkup(
    createElement(NameLink, { href } as Parameters<typeof NameLink>[0], "דן כהן"),
  );

describe("NameLink", () => {
  it("is the bare name with no address: no element, no muted look, no (בקרוב)", () => {
    expect(html(null)).toBe("דן כהן");
  });
  it("is a link with an address", () => {
    expect(html("/players/9")).toMatch(/^<a [^>]*href="\/players\/9"[^>]*>דן כהן<\/a>$/);
  });
  it("covers its cell or card only when asked", () => {
    const covering = renderToStaticMarkup(
      createElement(
        NameLink,
        { href: "/players/9", cover: true } as Parameters<typeof NameLink>[0],
        "דן",
      ),
    );
    expect(covering).toMatch(/_cover_/);
    expect(html("/players/9")).not.toMatch(/_cover_/);
  });
});
