import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SPORT_ART } from ".";

// The courts' real size in metres x 10, and what is drawn beyond the outline: the football goals
// (2 m deep, each end) and the volleyball net's overhang (1 m past each sideline).
const OUTLINE = { football: [1050, 680], basketball: [280, 150], volleyball: [180, 90] };
const BEYOND = { football: [40, 0], basketball: [0, 0], volleyball: [0, 20] };

/** The points a path visits (M, H, V, A, in absolute or relative form; an arc's end point only). */
function pathPoints(d: string): [number, number][] {
  const points: [number, number][] = [];
  let cx = 0;
  let cy = 0;
  for (const [, cmd, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (args ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];
    const rel = cmd === cmd?.toLowerCase();
    const at = (v: number, cur: number) => (rel ? cur + v : v);
    switch (cmd?.toUpperCase()) {
      case "M":
        [cx, cy] = [at(n[0] ?? 0, cx), at(n[1] ?? 0, cy)];
        break;
      case "H":
        cx = at(n[0] ?? 0, cx);
        break;
      case "V":
        cy = at(n[0] ?? 0, cy);
        break;
      case "A":
        // rx ry rotation large-arc sweep x y: only the end point is a position.
        [cx, cy] = [at(n[5] ?? 0, cx), at(n[6] ?? 0, cy)];
        break;
      default:
        throw new Error(`pathPoints: unsupported path command "${cmd}"`);
    }
    points.push([cx, cy]);
  }
  return points;
}

const sports = Object.entries(SPORT_ART).flatMap(([sport, art]) => (art ? [[sport, art]] : []));

function num(tag: string, name: string): number {
  const m = new RegExp(`\\s${name}="(-?[\\d.]+)"`).exec(tag);
  return Number(m?.[1] ?? Number.NaN);
}

function viewBox(markup: string): number[] {
  const m = /viewBox="([^"]+)"/.exec(markup);
  return (m?.[1] ?? "").split(" ").map(Number);
}

describe("sport art", () => {
  it("covers football, basketball and volleyball", () => {
    expect(sports.map(([s]) => s).sort()).toEqual(Object.keys(OUTLINE).sort());
  });

  for (const [sport, art] of sports as [
    keyof typeof OUTLINE,
    NonNullable<(typeof SPORT_ART)[keyof typeof SPORT_ART]>,
  ][]) {
    describe(sport, () => {
      const land = renderToStaticMarkup(art.landscape);
      const port = renderToStaticMarkup(art.portrait);

      it("fits whole: meet, one group, portrait is the landscape turned", () => {
        for (const m of [land, port]) {
          expect(m).toContain('preserveAspectRatio="xMidYMid meet"');
          expect(m).toContain('aria-hidden="true"');
          expect(m.match(/<g[ >]/g)).toHaveLength(1);
        }
        expect(land).not.toContain("rotate(90)");
        expect(port).toContain('transform="rotate(90)"');
        const [x, y, w, h] = viewBox(land) as [number, number, number, number];
        expect(viewBox(port)).toEqual([-(y + h), x, h, w]);
      });

      it("draws the court's true outline and nothing else changes its proportions", () => {
        const [ow, oh] = OUTLINE[sport] as [number, number];
        const [bw, bh] = BEYOND[sport] as [number, number];
        expect(land).toContain(`x="0" y="0" width="${ow}" height="${oh}"`);
        const [, , w, h] = viewBox(land) as [number, number, number, number];
        expect([w, h]).toEqual([ow + bw, oh + bh]);
      });

      it("draws every shape inside the viewBox with a non-scaling stroke", () => {
        const [x, y, w, h] = viewBox(land) as [number, number, number, number];
        const shapes = land.match(/<(line|rect|circle|path)\b[^>]*>/g) ?? [];
        expect(shapes.length).toBeGreaterThan(3);
        const inside = (px: number, py: number) =>
          px >= x - 1e-6 && px <= x + w + 1e-6 && py >= y - 1e-6 && py <= y + h + 1e-6;
        for (const tag of shapes) {
          expect(tag).toContain('vector-effect="non-scaling-stroke"');
          if (tag.startsWith("<line")) {
            expect(inside(num(tag, "x1"), num(tag, "y1"))).toBe(true);
            expect(inside(num(tag, "x2"), num(tag, "y2"))).toBe(true);
          } else if (tag.startsWith("<rect")) {
            const [rx, ry] = [num(tag, "x"), num(tag, "y")];
            expect(inside(rx, ry)).toBe(true);
            expect(inside(rx + num(tag, "width"), ry + num(tag, "height"))).toBe(true);
          } else if (tag.startsWith("<circle")) {
            const [cx, cy, r] = [num(tag, "cx"), num(tag, "cy"), num(tag, "r")];
            expect(inside(cx - r, cy - r)).toBe(true);
            expect(inside(cx + r, cy + r)).toBe(true);
          } else {
            const d = /\sd="([^"]+)"/.exec(tag)?.[1] ?? "";
            const points = pathPoints(d);
            expect(points.length).toBeGreaterThan(1);
            for (const [px, py] of points) expect(inside(px, py)).toBe(true);
          }
        }
      });
    });
  }

  it("is used only by the hero band, the venues' homes and their posters, and only through the folder's index: one drawing per sport", () => {
    const srcRoot = fileURLToPath(new URL("../../..", import.meta.url));
    const ownFolder = fileURLToPath(new URL(".", import.meta.url));
    const users: string[] = [];
    const deepImports: string[] = [];
    const walk = (dir: string) => {
      if (join(dir, "/") === join(ownFolder, "/")) return;
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name)) {
          const source = readFileSync(p, "utf8");
          if (source.includes("SPORT_ART")) users.push(e.name);
          // Any import of the folder other than its index (`.../hero-sport-art/football`).
          if (/from\s+["'][^"']*hero-sport-art\/[^"']+["']/.test(source)) deepImports.push(e.name);
        }
      }
    };
    walk(srcRoot);
    expect(users.sort()).toEqual(["court-ground.tsx", "hero-band.tsx", "homes.tsx"]);
    expect(deepImports).toEqual([]);
  });
});
