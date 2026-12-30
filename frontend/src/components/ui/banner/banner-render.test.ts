import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BannerSlide } from "@/lib/banner-slide";
import { Banner } from "./banner";

const slide = (key: string): BannerSlide => ({
  key,
  title: `כותרת ${key}`,
  text: "מילים",
  button: "לשם",
  href: "/songs",
  photo: { src: "/a.webp", srcSet: "/a.webp 800w", focus: "center" },
  credit: null,
});

describe("Banner", () => {
  const out = renderToStaticMarkup(
    createElement(Banner, { slides: [slide("א"), slide("ב")], crumbs: [], label: "באנר" }),
  );
  it("has slide titles that are no headings, so the page's h1 comes first", () => {
    expect(out).toContain(">כותרת א</p>");
    expect(out).not.toMatch(/<h\d/);
  });
});
