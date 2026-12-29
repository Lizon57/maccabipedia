import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlayerTile } from "./player-tile";

const tile = (href: string | null, photo: { src: string; position: string } | null) =>
  renderToStaticMarkup(
    // biome-ignore lint/correctness/noChildrenProp: in a .ts file the types ask for it as a prop
    createElement(PlayerTile, { href, photo, children: "שם" }),
  );

describe("PlayerTile", () => {
  it("holds the photo back until the page has loaded, for a reader with scripts", () => {
    const out = tile("/players/7", { src: "https://pictures.test/a.jpg", position: "50% 20%" });
    expect(out.replace(/<noscript>.*?<\/noscript>/, "")).not.toContain("<img");
  });

  it("shows it lazily with no scripts, as decoration, anchored where the list says", () => {
    const out = tile("/players/7", { src: "https://pictures.test/a.jpg", position: "50% 20%" });
    expect(out).toMatch(/^<a [^>]*href="\/players\/7"/);
    expect(out).toContain('alt=""');
    expect(out).toContain('loading="lazy"');
    expect(out).toContain("object-position:50% 20%");
    expect(out).not.toContain("<svg");
  });

  it("draws a silhouette with no photo, and no link with no page", () => {
    const out = tile(null, null);
    expect(out).toMatch(/^<div /);
    expect(out).toContain('<svg class="');
    expect(out).toContain('aria-hidden="true"');
    expect(out).not.toContain("<img");
  });
});
