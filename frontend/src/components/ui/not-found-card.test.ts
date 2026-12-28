import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NOT_FOUND_TEXT, NOT_FOUND_TITLE, NotFoundCard } from "./not-found-card";

describe("NotFoundCard", () => {
  const links = [[{ href: "/players", label: "שחקנים" }]];
  const out = renderToStaticMarkup(createElement(NotFoundCard, { links }));

  it("is the failure card with the ways on as plain links, and no retry", () => {
    expect(out).toContain(`${NOT_FOUND_TITLE}</h1>`);
    expect(out).toContain(NOT_FOUND_TEXT);
    expect(out).toMatch(/<a [^>]*href="\/players"[^>]*>שחקנים<\/a>/);
    expect(out).not.toContain("נסו שוב");
    expect(out).not.toContain("<button");
    expect(out).not.toContain("<script");
  });
});
