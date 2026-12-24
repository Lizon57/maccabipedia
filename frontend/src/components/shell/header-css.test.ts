import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const header = read("./site-header.module.css");
const nav = read("./site-nav.module.css");

describe("header focus and print CSS", () => {
  it("keeps the header's own controls from scrolling the page on focus", () => {
    expect(header).toMatch(
      /\.header :is\(a, button, summary\) \{\s*scroll-margin-block-start: -12rem/,
    );
  });

  it("takes the menu's scroll boxes out of that: phone links and sections, desktop panel links", () => {
    expect(nav).toMatch(/\.nav\.nav :is\(a, summary\) \{\s*scroll-margin-block-start: 0;/);
    expect(nav).toMatch(/\.nav\.nav \.panel a \{\s*scroll-margin-block-start: 0;/);
    // The desktop row's own summaries go back to the header's rule.
    expect(nav).toMatch(/\.nav\.nav :is\(a, summary\) \{\s*scroll-margin-block-start: -12rem/);
  });

  it("prints the header whole, not slim", () => {
    const print = header.slice(header.indexOf("@media print"));
    expect(print).toContain("clip-path: none");
    expect(print).toContain('.header[data-slim]:not(:has(nav[data-open="true"]))');
    expect(print).toContain("--cut: -100lvh");
    expect(print).toContain("--full-visibility: visible");
    expect(print).toContain("--logo-visibility: hidden");
  });

  it("counts the yellow line in the panel's fallback height", () => {
    expect(nav).toMatch(
      /--dim-top,\s*var\(--header-row-1-desktop\) \+ var\(--header-row-2-desktop\) \+ var\(--header-line\)/,
    );
  });
});
