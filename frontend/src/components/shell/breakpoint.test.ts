import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The header and the nav switch layout at the same width, or the page breaks between them.
function minWidths(file: string): string[] {
  const css = readFileSync(new URL(file, import.meta.url), "utf8");
  return [...css.matchAll(/@media\s*\(min-width:\s*([^)]+)\)/g)].map((m) => (m[1] ?? "").trim());
}

describe("shell breakpoint", () => {
  it("is the same in the header and the nav CSS", () => {
    const header = minWidths("./site-header.module.css");
    const nav = minWidths("./site-nav.module.css");
    expect(header.length).toBeGreaterThan(0);
    expect(new Set(header).size).toBe(1);
    expect(new Set(nav)).toEqual(new Set(header));
  });

  it("matches DESKTOP_QUERY in site-nav.tsx", () => {
    const [width] = minWidths("./site-header.module.css");
    const source = readFileSync(new URL("./site-nav.tsx", import.meta.url), "utf8");
    expect(source).toContain(`"(min-width: ${width})"`);
  });

  it("uses the header's width for the hero band's disc rule, beside its own 48rem content query", () => {
    const [width] = minWidths("./site-header.module.css");
    const band = minWidths("../ui/hero-band.module.css");
    expect(new Set(band)).toEqual(new Set(["48rem", width]));
  });

  it("keeps the game hero's rows on the content query only (the disc rule is the band's)", () => {
    const hero = minWidths("../game/game-hero.module.css");
    expect(new Set(hero)).toEqual(new Set(["48rem"]));
  });
});
