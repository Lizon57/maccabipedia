import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CornerBadge } from "./corner-badge";

const props = { children: "7" };
const markup = renderToStaticMarkup(createElement(CornerBadge, props));
const box = Number(/viewBox="0 0 (\d+) \1"/.exec(markup)?.[1]);

describe("corner badge", () => {
  it("shows its content once and hides the drawing from screen readers", () => {
    expect(markup.replace(/<[^>]+>/g, "")).toBe("7");
    expect(markup).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it("scales the drawing in the CSS by the same box as its viewBox (24 is the badge)", () => {
    const css = readFileSync(new URL("./corner-badge.module.css", import.meta.url), "utf8");
    expect(css).toContain(`--box: calc(var(--corner-badge) * ${box} / 24)`);
  });

  it("draws a real notch: every point inside the box, the same from both sides", () => {
    const d = /class="[^"]*edge[^"]*" d="([^"]+)"/.exec(markup)?.[1] ?? "";
    const arcs = [...d.matchAll(/A\S+ \S+ 0 0 [01] (\S+) ([\d.]+)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    expect(arcs).toHaveLength(3);
    for (const n of arcs.flat()) {
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(box);
    }
    const [first, second] = arcs as [number[], number[]];
    expect([...first].reverse()).toEqual(second);
  });
});
