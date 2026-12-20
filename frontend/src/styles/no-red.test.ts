import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Owner rule (T08): no red anywhere in the UI. Scans every .css and .tsx under src/ for colour
// literals and fails on a red hue.

const SRC = path.join(import.meta.dirname, "..");

const NAMED_REDS = [
  "red",
  "crimson",
  "darkred",
  "firebrick",
  "indianred",
  "maroon",
  "tomato",
  "orangered",
  "salmon",
  "lightcoral",
  "darksalmon",
  "lightsalmon",
  "mediumvioletred",
  "palevioletred",
  "deeppink",
  "hotpink",
  "pink",
  "lightpink",
  "brown",
];

/** True when the hue (degrees) and saturation (0..1) read as red: about 330 to 20 degrees. */
function isRed(hue: number, saturation: number): boolean {
  const h = ((hue % 360) + 360) % 360;
  return saturation >= 0.35 && (h >= 330 || h <= 20);
}

function rgbToHueSat(r: number, g: number, b: number): [number, number] {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  if (d === 0) return [0, 0];
  const l = (max + min) / 2;
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s];
}

function parseChannel(value: string): number {
  return value.endsWith("%") ? (Number.parseFloat(value) / 100) * 255 : Number.parseFloat(value);
}

/**
 * The places where a named colour can sit. CSS: every declaration value (custom properties,
 * shorthands, shadows and gradients too); property names, selectors and class names are not
 * values. TSX: every quoted string, which covers JSX attribute values and style objects.
 * Comments are dropped first.
 */
function namedColourSpots(text: string, kind: "css" | "tsx"): string[] {
  if (kind === "css") {
    const css = text.replace(/\/\*[\s\S]*?\*\//g, "");
    return [...css.matchAll(/[\w-]+\s*:\s*([^;{}]+)/g)].map((m) => m[1] as string);
  }
  const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  return [...code.matchAll(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`]*`/g)].map((m) => m[0]);
}

/** Every colour literal in the text that reads as red. */
function findReds(text: string, kind: "css" | "tsx" = "css"): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g)) {
    let hex = m[1] as string;
    if (hex.length <= 4) {
      hex = [...hex].map((c) => c + c).join("");
    }
    const [h, s] = rgbToHueSat(
      Number.parseInt(hex.slice(0, 2), 16),
      Number.parseInt(hex.slice(2, 4), 16),
      Number.parseInt(hex.slice(4, 6), 16),
    );
    if (isRed(h, s)) found.push(m[0]);
  }
  for (const m of text.matchAll(/\brgba?\(\s*([^)]*)\)/gi)) {
    const parts = (m[1] as string).split(/[\s,/]+/).filter(Boolean);
    const [r, g, b] = parts.slice(0, 3).map(parseChannel);
    if (r === undefined || g === undefined || b === undefined) continue;
    const [h, s] = rgbToHueSat(r, g, b);
    if (isRed(h, s)) found.push(m[0]);
  }
  for (const m of text.matchAll(/\bhsla?\(\s*([^)]*)\)/gi)) {
    const parts = (m[1] as string).split(/[\s,/]+/).filter(Boolean);
    const h = Number.parseFloat(parts[0] ?? "");
    const s = Number.parseFloat(parts[1] ?? "") / 100;
    if (Number.isFinite(h) && Number.isFinite(s) && isRed(h, s)) found.push(m[0]);
  }
  const named = new RegExp(`(?<![\\w-])(${NAMED_REDS.join("|")})(?![\\w-])`, "gi");
  for (const value of namedColourSpots(text, kind)) {
    for (const n of value.matchAll(named)) found.push(n[0]);
  }
  return found;
}

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(css|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe("no red anywhere", () => {
  it("detects reds and leaves the site palette alone", () => {
    expect(findReds("color: #d00;")).toEqual(["#d00"]);
    expect(findReds("color: #c0392b;")).toHaveLength(1);
    expect(findReds("background: rgb(220 20 60 / 50%);")).toHaveLength(1);
    expect(findReds("color: hsl(355 80% 50%);")).toHaveLength(1);
    expect(findReds("border-color: crimson;")).toEqual(["crimson"]);
    expect(findReds('<path fill="red" />', "tsx")).toEqual(["red"]);
    // Named reds in any CSS value: custom properties, shadows, gradients.
    expect(findReds(":root { --color-loss: red; }")).toEqual(["red"]);
    expect(findReds(":root { --result-loss: crimson; }")).toEqual(["crimson"]);
    expect(findReds(".a { box-shadow: 0 0 4px tomato; }")).toEqual(["tomato"]);
    expect(findReds(".a { background: linear-gradient(red, navy); }")).toEqual(["red"]);
    // Named reds in TSX strings and attributes.
    expect(findReds('<p style={{ color: "red" }} />', "tsx")).toEqual(["red"]);
    expect(findReds('<stop stopColor="crimson" />', "tsx")).toEqual(["crimson"]);
    for (const ok of [
      "#021952",
      "#ffdd00",
      "#195da6",
      "#5d6878",
      "#f4f6f9",
      "#fff",
      "rgb(2 25 82 / 35%)",
      "hsl(220 60% 20%)",
      ".red-herring { color: var(--x); }",
      ":root { --color-red: #021952; }",
      ".a { color: var(--color-red); }",
      "/* no red here */ .a { color: #fff; }",
    ]) {
      expect(findReds(ok), ok).toEqual([]);
    }
    expect(findReds('<p className="red-herring" />', "tsx")).toEqual([]);
    expect(findReds("// never red\nconst a = 1;", "tsx")).toEqual([]);
  });

  it("finds no red colour in any .css or .tsx file under src/", () => {
    const files = sourceFiles(SRC);
    expect(files.length).toBeGreaterThan(5);
    const hits = files.flatMap((file) =>
      findReds(readFileSync(file, "utf8"), file.endsWith(".css") ? "css" : "tsx").map(
        (lit) => `${path.relative(SRC, file)}: ${lit}`,
      ),
    );
    expect(hits).toEqual([]);
  });
});
