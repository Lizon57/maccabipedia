import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Every foreground/background pair in use, resolved from the role tokens to hex (WCAG 2.x).
// Enforced: text 4.5:1; disabled text, border-strong, focus and ring 3:1. Decorative lines
// (non-informational, WCAG 1.4.11 exempt) are asserted at their real floor, so a colour drift fails.

const TOKENS = path.join(import.meta.dirname, "tokens");

function declarations(file: string): Map<string, string> {
  const css = readFileSync(path.join(TOKENS, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return new Map(
    [...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [
      m[1] as string,
      (m[2] as string).trim(),
    ]),
  );
}

const tokens = new Map([...declarations("palette.css"), ...declarations("colors.css")]);

function hex(role: string): string {
  let value = tokens.get(`--${role}`);
  for (let i = 0; i < 5 && value?.startsWith("var("); i++) {
    value = tokens.get((value.match(/var\((--[\w-]+)\)/) as RegExpMatchArray)[1] as string);
  }
  if (!value || !/^#[0-9a-f]{6}$/.test(value)) throw new Error(`--${role} does not resolve to hex`);
  return value;
}

function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(hex(a)), luminance(hex(b))].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const LIGHT = ["color-bg-page", "color-bg-surface"];
const TINT = ["color-bg-tint", "color-bg-goal-label", "color-bg-won-set", "color-bg-track"];
const PALE = ["color-bg-tile-pale"];
const NAVY = ["color-bg-inverse", "color-bg-inverse-raised"];

const text: [string, string[]][] = [
  ["color-fg", LIGHT],
  ["color-fg-secondary", LIGHT],
  ["color-fg-muted", [...LIGHT, ...TINT]],
  ["color-fg", TINT],
  ["color-fg-secondary", TINT],
  ["color-fg-strong", [...LIGHT, "color-bg-accent"]],
  // On the accent: the squad's top scorer. On the tint and the leader's row: names that link.
  [
    "color-fg-brand",
    [...LIGHT, "color-bg-tint", "color-bg-leader-row", "color-bg-track", "color-bg-accent"],
  ],
  ["color-fg-on-accent", ["color-bg-accent"]],
  // A button under a mouse (T156).
  ["color-fg-brand", ["color-bg-hover", "color-bg-tint-hover"]],
  ["color-fg-muted", ["color-bg-hover"]],
  ["color-fg-inverse", ["color-bg-brand-hover"]],
  ["color-fg-inverse-accent", ["color-bg-brand-hover"]],
  ["color-fg-inverse", ["color-bg-brand", ...NAVY]],
  ["color-fg-inverse-secondary", ["color-bg-brand", ...NAVY]],
  ["color-fg-inverse-muted", NAVY],
  // The collectible tiles (T66): the name, the number and "(בקרוב)" on each ground.
  ["color-fg-strong", PALE],
  ["color-fg-brand", PALE],
  ["color-fg-secondary", [...PALE, "color-bg-accent"]],
  ["color-fg-inverse-accent", NAVY],
  // The table of contents' bar (the section) and the squad's shirt numbers: yellow on the brand blue.
  ["color-fg-inverse-accent", ["color-bg-brand"]],
  ["result-winner-fg", ["result-winner-bg"]],
];

const faint: [string, string[]][] = [
  ["color-fg-disabled", LIGHT],
  ["color-fg-inverse-disabled", NAVY],
  // Unbuilt menu entries on the slim header's blue.
  ["color-fg-inverse-muted", ["color-bg-brand"]],
  ["color-border-strong", LIGHT],
  ["color-border-inverse-strong", ["color-bg-brand"]],
  ["color-focus-ring", LIGHT],
  ["color-focus", ["color-focus-ring", "color-bg-brand", ...NAVY]],
  // Graphics with an accessible name (WCAG 1.4.11): the event icons and the card strokes.
  ["color-card-red", LIGHT],
  ["color-border-relegation", LIGHT],
  ["color-card-stroke", LIGHT],
  ["color-icon-in", [...LIGHT, ...TINT]],
  // The squad icons: yellow glyph on the blue disc, the coach silhouette on its tint.
  ["color-fg-inverse-accent", ["color-bg-brand"]],
  ["color-fg-muted", ["color-bg-tint"]],
  ["color-icon-out", [...LIGHT, "color-bg-tint"]],
  // The table of contents' lines on the page: the grey ones are all a laptop shows (T38), the blue
  // one marks the place, the long dark ones the two parts.
  ["color-bg-brand", LIGHT],
];

// Decorative lines: the content next to them carries the meaning. Each floor is the real ratio
// rounded down; blue-500 on blue-950 is 2.50:1, below the 3:1 the plan expected.
const decorative: [string, string, number][] = [
  ["color-border", "color-bg-surface", 1.6],
  ["color-border", "color-bg-page", 1.5],
  ["color-border-soft", "color-bg-surface", 1.2],
  ["color-border-soft", "color-bg-page", 1.1],
  ["color-border-accent", "color-bg-surface", 1.3],
  ["color-border-accent", "color-bg-page", 1.2],
  ["color-border-accent", "color-bg-inverse", 12],
  ["color-border-inverse", "color-bg-inverse", 2.4],
  ["result-plain-border-inverse", "color-bg-inverse", 2.4],
  ["color-border-inverse-soft", "color-bg-inverse", 1.5],
  ["color-border-inverse-soft", "color-bg-inverse-raised", 1.4],
  ["color-border-on-brand", "color-bg-brand", 1.5],
  ["color-border-goal-label", "color-bg-goal-label", 1.5],
  ["color-border-top-scorer", "color-bg-surface", 1.5],
  ["color-bg-level", "color-bg-surface", 1.6],
  ["color-bg-tint", "color-bg-surface", 1.05],
];

const cases = (min: number, rows: [string, string[]][]) =>
  rows.flatMap(([fg, bgs]) => bgs.map((bg) => [fg, bg, min] as const));

describe("contrast", () => {
  it.each(cases(4.5, text))("%s on %s is at least %d:1", (fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min);
  });

  it.each(cases(3, faint))("%s on %s is at least %d:1", (fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min);
  });

  it.each(decorative)("%s on %s is at least %d:1 (decorative)", (fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min);
  });

  it("computes known ratios", () => {
    expect(ratio("color-fg-inverse", "color-bg-inverse")).toBeGreaterThan(16);
    expect(ratio("color-bg-surface", "color-bg-surface")).toBe(1);
  });
});

// The poster tile's veil (T54): its words stand on 85% navy or more, over a picture of any colour.
it("keeps the words of a poster readable over a white picture", () => {
  const share =
    Number(
      tokens.get("--color-banner-shade-soft")?.match(/var\(--color-bg-inverse\) (\d+)%/)?.[1],
    ) / 100;
  const mixed = [1, 3, 5].map((at) =>
    Math.round(
      share * Number.parseInt(hex("color-bg-inverse").slice(at, at + 2), 16) + (1 - share) * 255,
    ),
  );
  const ground = `#${mixed.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
  for (const role of ["color-fg-inverse", "color-fg-inverse-secondary"]) {
    const [hi, lo] = [luminance(hex(role)), luminance(ground)].sort((a, b) => b - a) as [
      number,
      number,
    ];
    expect((hi + 0.05) / (lo + 0.05), role).toBeGreaterThanOrEqual(4.5);
  }
});
