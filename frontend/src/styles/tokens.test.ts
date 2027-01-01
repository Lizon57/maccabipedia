import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { walk } from "./source-files";

// Design-token rules (T23) as tests: the index, the palette, roles only in components, every var()
// defined, and media widths equal to the viewport tokens.

const SRC = path.join(import.meta.dirname, "..");
const TOKENS = path.join(import.meta.dirname, "tokens");
const ORDER = [
  "palette.css",
  "colors.css",
  "typography.css",
  "spacing.css",
  "shape.css",
  "viewports.css",
  "shell.css",
  "layers.css",
  "motion.css",
];

const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "");
const read = (file: string) => readFileSync(file, "utf8");

const cssFiles = walk(SRC, /\.css$/);
const codeFiles = walk(SRC, /\.tsx?$/).filter((f) => !/\.test\.tsx?$/.test(f));
const rel = (f: string) => path.relative(SRC, f).replaceAll("\\", "/");

/** Declaration values of a CSS text (comments dropped). */
function cssValues(css: string): string[] {
  return [...stripComments(css).matchAll(/[\w-]+\s*:\s*([^;{}]+)/g)].map((m) => m[1] as string);
}

/** Quoted strings of a TS/TSX text (comments dropped). */
function codeStrings(text: string): string[] {
  const code = stripComments(text).replace(/^\s*\/\/.*$/gm, "");
  return [...code.matchAll(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`]*`/g)].map((m) => m[0]);
}

function declaredIn(css: string): string[] {
  return [...stripComments(css).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1] as string);
}

describe("token files", () => {
  it("the index imports every file in tokens/, once each, in order", () => {
    const index = read(path.join(SRC, "styles/tokens.css"));
    const imports = [...index.matchAll(/@import\s+"\.\/tokens\/([\w-]+\.css)"/g)].map((m) => m[1]);
    expect(imports).toEqual(ORDER);
    expect(readdirSync(TOKENS).sort()).toEqual([...ORDER].sort());
  });

  it("every --text-* size is in rem, so the browser's font size scales the text", () => {
    const sizes = [
      ...stripComments(read(path.join(TOKENS, "typography.css"))).matchAll(
        /(--text-[\w-]+)\s*:\s*([^;]+);/g,
      ),
    ];
    expect(sizes.length).toBeGreaterThan(0);
    const notRem = sizes.filter((m) => !/^\d*\.?\d+rem$/.test((m[2] as string).trim()));
    expect(notRem.map((m) => m[1])).toEqual([]);
  });

  it("each token is defined in one file only", () => {
    const owner = new Map<string, string>();
    const dupes: string[] = [];
    for (const file of ORDER) {
      for (const name of new Set(declaredIn(read(path.join(TOKENS, file))))) {
        const other = owner.get(name);
        if (other) dupes.push(`${name}: ${other}, ${file}`);
        else owner.set(name, file);
      }
    }
    expect(dupes).toEqual([]);
  });
});

describe("palette", () => {
  const palette = stripComments(read(path.join(TOKENS, "palette.css")));
  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const expected = [
    ...["blue", "yellow", "gray"].flatMap((hue) => steps.map((s) => `--${hue}-${s}`)),
    "--white",
    "--black",
    "--card-red",
  ];

  it("is 3 ramps of 11 steps, white, black and the red card, all 6-digit hex", () => {
    const decls = [...palette.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)];
    expect(decls.map((m) => m[1])).toEqual(expected);
    for (const m of decls) expect(m[2], m[1]).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("is used only in colors.css", () => {
    const names = new RegExp(`var\\(\\s*(${expected.join("|")})\\s*[,)]`);
    const skip = ["styles/tokens/colors.css", "styles/tokens/palette.css"];
    const hits = [
      ...cssFiles
        .filter((f) => !skip.includes(rel(f)))
        .filter((f) => names.test(stripComments(read(f)))),
      ...codeFiles.filter((f) => codeStrings(read(f)).some((s) => names.test(s))),
    ].map(rel);
    expect(hits).toEqual([]);
  });
});

const COLOUR_WORDS = [
  "white",
  "black",
  "gray",
  "grey",
  "silver",
  "navy",
  "blue",
  "yellow",
  "gold",
  "orange",
  "green",
  "teal",
  "aqua",
  "cyan",
  "purple",
  "violet",
  "indigo",
  "lime",
  "olive",
  "ivory",
  "beige",
  "khaki",
];
const WORD = new RegExp(`(?<![\\w#-])(${COLOUR_WORDS.join("|")})(?![\\w-])`, "i");
const LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

// transparent and currentColor are keywords, not colours; color-mix() derives a role from roles.
// In TS only literals count: strings like tone="navy" are prop values, not colours.
function colourLiterals(spots: string[], words = true): string[] {
  return spots
    .map((s) => s.replace(/color-mix\(/g, "mix("))
    .filter((s) => LITERAL.test(s) || (words && WORD.test(s)));
}

describe("components use roles", () => {
  it("has no colour literal or colour word outside palette.css", () => {
    const hits: string[] = [];
    for (const file of cssFiles) {
      if (rel(file) === "styles/tokens/palette.css") continue;
      for (const v of colourLiterals(cssValues(read(file)))) hits.push(`${rel(file)}: ${v.trim()}`);
    }
    for (const file of codeFiles) {
      for (const v of colourLiterals(codeStrings(read(file)), false))
        hits.push(`${rel(file)}: ${v.trim()}`);
    }
    expect(hits).toEqual([]);
  });

  it("detects literals and leaves roles alone", () => {
    expect(colourLiterals(["#fff", "rgb(0 0 0)", "1px solid white", "oklch(1 0 0)"])).toHaveLength(
      4,
    );
    expect(
      colourLiterals([
        "var(--color-bg-surface)",
        "1px solid var(--color-border)",
        "color-mix(in srgb, var(--color-shadow) 35%, transparent)",
        "currentColor",
        "var(--white)",
      ]),
    ).toEqual([]);
  });
});

// Two rules (T27): a z-index is "auto" or a --z-* layer, and the three families (spacing, radius,
// text) take a token, not a px; an optical value says so with "px-ok: reason" on its line.
const FAMILY =
  /^(?!scroll-|margin-trim)[\w-]*(gap|pad|padding|margin|radius|font-size|line-height)/;
// More than 2px, so hairlines pass; "* 1px" is a unit conversion, not a literal. A minus sign counts.
const PX = /(?<![\w.])(?<!\*\s*)-?(\d*\.?\d+)px\b/g;

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

/** The text with every comment blanked, line breaks kept, so a comment hides and shifts nothing. */
const blank = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));

/** "line: declaration" for each z-index that is neither auto nor a --z-* layer. */
function bareZIndexes(css: string): string[] {
  const code = blank(css);
  return [...code.matchAll(/(?<![\w-])z-index\s*:\s*([^;}]+)/g)]
    .filter((m) => !/^(auto|var\(--z-[\w-]+\))$/.test((m[1] as string).trim()))
    .map((m) => `${lineOf(code, m.index)}: ${m[0].trim()}`);
}

/** "line: declaration" for each px length over 2px in a family that is not marked
 * `px-ok: reason` on its own line (read from the raw text, where the comment is). */
function unmarkedPx(css: string): string[] {
  const code = blank(css);
  const hits: string[] = [];
  for (const m of code.matchAll(/(?<![\w])(--[\w-]+|[\w-]+)\s*:\s*([^;{}]*)/g)) {
    if (!FAMILY.test(m[1] as string)) continue;
    if (![...(m[2] as string).matchAll(PX)].some((p) => Number(p[1]) > 2)) continue;
    const end = css.indexOf("\n", m.index + m[0].length);
    const spot = css.slice(css.lastIndexOf("\n", m.index) + 1, end === -1 ? undefined : end);
    const marker = /font|line-height/.test(m[1] as string)
      ? /(?:px|type)-ok:\s*[^\s*/]/
      : /px-ok:\s*[^\s*/]/;
    if (!marker.test(spot)) hits.push(`${lineOf(code, m.index)}: ${m[0].trim()}`);
  }
  return hits;
}

const componentCss = cssFiles.filter((f) => !rel(f).startsWith("styles/tokens/"));

describe("layers and px", () => {
  it("every z-index is auto or a --z-* layer", () => {
    const bad = componentCss.flatMap((f) => bareZIndexes(read(f)).map((h) => `${rel(f)}:${h}`));
    expect(bad).toEqual([]);
  });

  it("every gap, padding, margin, radius and text size uses a token, or says px-ok", () => {
    const bad = componentCss.flatMap((f) => unmarkedPx(read(f)).map((h) => `${rel(f)}:${h}`));
    expect(bad).toEqual([]);
  });

  it("the two matchers find a planted violation and leave the allowed forms alone", () => {
    expect(bareZIndexes(".a {\n  z-index: 7;\n}")).toEqual(["2: z-index: 7"]);
    expect(bareZIndexes(".a { z-index: auto; } .b { z-index: var(--z-toc); }")).toEqual([]);
    expect(bareZIndexes("/* z-index: 5 */ .a { z-index: var(--z-toc); }")).toEqual([]);
    expect(unmarkedPx(".a {\n  gap: 6px;\n  padding: 4px 1px;\n}")).toEqual([
      "2: gap: 6px",
      "3: padding: 4px 1px",
    ]);
    // A minus sign, a custom property named for padding, and a comment with a colon before it.
    expect(unmarkedPx(".a { margin-inline-end: -24px; }")).toHaveLength(1);
    expect(unmarkedPx(".a { --cell-pad: 7px; }")).toHaveLength(1);
    expect(unmarkedPx("/* Phones: smaller */ .a { gap: 6px; }")).toHaveLength(1);
    // A reason is needed; a comment that only names a declaration is nothing.
    expect(unmarkedPx(".a { gap: 6px; /* px-ok: */ }")).toHaveLength(1);
    // A type-ok excuses a text property, never a space.
    expect(unmarkedPx(".a { gap: 6px; /* type-ok: a drawn letter */ }")).toHaveLength(1);
    expect(unmarkedPx(".a { font-size: 8.5px; /* type-ok: a drawn letter */ }")).toEqual([]);
    expect(unmarkedPx("/* was gap: 6px */ .a { gap: var(--space-1); }")).toEqual([]);
    expect(unmarkedPx(".a {\n  font-size: 8.5px; /* type-ok: a letter */\n}")).toEqual([]);
    expect(
      unmarkedPx(
        ".a { gap: var(--space-2) 1px; margin: calc(2 * 1px); width: 40px; scroll-padding: 9px; }",
      ),
    ).toEqual([]);
  });
});

// Text roles (T90): a size, weight and line height is a role token, so a new text picks the role of its
// job; the few drawn texts say "type-ok: reason" on the declaration's line.
const SIZE = /^var\(--text-(?:small|body|control|title|section|page|number-(?:s|m|l|xl|2xl))\)$/;
const WEIGHT = /^var\(--weight-(?:regular|strong|bold)\)$/;
const LINE = /^var\(--line-(?:tight|normal|reading)\)$/;
const SHORTHAND = /^var\(--weight-\w+\)\s+var\(--text-[\w-]+\)\s*\/\s*var\(--line-\w+\)\s+\S/;

/** "line: declaration" for each text size, weight, line height or font shorthand that is not a
 * role token (or inherit) and has no `type-ok: reason` on its own line. */
function unmarkedType(css: string): string[] {
  const code = blank(css);
  const hits: string[] = [];
  for (const m of code.matchAll(
    /(?<![\w-])(--[\w-]*font-size|font-size|font-weight|line-height|font)\s*:\s*([^;{}]+)/g,
  )) {
    const name = m[1] as string;
    const value = (m[2] as string).trim().replace(/\s+/g, " ");
    const ok =
      value === "inherit" ||
      (name.endsWith("font-size")
        ? SIZE.test(value)
        : name === "font-weight"
          ? WEIGHT.test(value)
          : name === "line-height"
            ? LINE.test(value)
            : SHORTHAND.test(value));
    if (ok) continue;
    const end = css.indexOf("\n", m.index + m[0].length);
    const spot = css.slice(css.lastIndexOf("\n", m.index) + 1, end === -1 ? undefined : end);
    if (!/type-ok:\s*[^\s*/]/.test(spot)) hits.push(`${lineOf(code, m.index)}: ${name}: ${value}`);
  }
  return hits;
}

/** The `:focus-visible` rules that take the blue ring away and do not say what is drawn in its place:
 * the yellow outline alone is not seen on white (T142). What it cannot see, a stated yellow on a
 * light ground, `e2e/focus.spec.ts` does. */
function ringless(css: string): string[] {
  return [...blank(css).matchAll(/([^{}]*:focus-visible[^{}]*)\{([^{}]*)\}/g)]
    .filter(([, , body = ""]) => /box-shadow\s*:\s*none/.test(body) && !/outline\s*:/.test(body))
    .map(
      (match) =>
        `line ${lineOf(css, match.index + (match[0].length - match[0].trimStart().length))}`,
    );
}

describe("keyboard focus", () => {
  it("a rule with no ring states its outline", () => {
    expect(cssFiles.flatMap((f) => ringless(read(f)).map((hit) => `${rel(f)} ${hit}`))).toEqual([]);
  });

  it("finds a planted one, and leaves a stated outline and the inner ring alone", () => {
    expect(
      ringless("a {}\n.b:focus-visible {\n  outline-offset: -3px;\n  box-shadow: none;\n}"),
    ).toEqual(["line 2"]);
    expect(ringless(".b:focus-visible { outline: none; box-shadow: none; }")).toEqual([]);
    expect(ringless(".b:focus-visible { box-shadow: var(--focus-ring-inset); }")).toEqual([]);
  });
});

describe("text roles", () => {
  it("every size, weight and line height in a component is a role token, or says type-ok", () => {
    const bad = componentCss.flatMap((f) => unmarkedType(read(f)).map((h) => `${rel(f)}:${h}`));
    expect(bad).toEqual([]);
  });

  it("there are at most 10 text sizes, exactly 3 weights and 3 line heights", () => {
    const tokens = stripComments(read(path.join(TOKENS, "typography.css")));
    const values = (prefix: string) =>
      [...tokens.matchAll(new RegExp(`--${prefix}-[\\w-]+\\s*:\\s*([^;]+);`, "g"))].map((m) =>
        (m[1] as string).trim(),
      );
    // The page title is 2rem, as number-s, and 3.5rem from 48rem, as number-l: the same sizes.
    expect(new Set(values("text")).size).toBeLessThanOrEqual(10);
    expect(new Set(values("weight")).size).toBe(3);
    expect(new Set(values("line")).size).toBe(3);
  });

  it("finds a planted size, weight, line height and shorthand, and leaves the roles alone", () => {
    expect(unmarkedType(".a { font-size: 1.5rem; }")).toHaveLength(1);
    expect(unmarkedType(".a { font-size: 0.6em; }")).toHaveLength(1);
    expect(unmarkedType(".a { --chip-font-size: 15px; }")).toHaveLength(1);
    expect(unmarkedType(".a { font-weight: 700; }")).toHaveLength(1);
    expect(unmarkedType(".a { line-height: 1.25; }")).toHaveLength(1);
    expect(unmarkedType(".a { font: 500 0.8125rem / 1.35 Consolas, monospace; }")).toHaveLength(1);
    expect(unmarkedType(".a { font-size: 1rem; /* type-ok: */ }")).toHaveLength(1);
    expect(unmarkedType(".a { font-size: 1rem; /* type-ok: a drawn letter */ }")).toEqual([]);
    expect(
      unmarkedType(
        ".a { font: inherit; font-size: var(--text-body); font-weight: var(--weight-bold); line-height: var(--line-reading); }",
      ),
    ).toEqual([]);
    expect(
      unmarkedType(
        ".a { font: var(--weight-regular) var(--text-small) / var(--line-normal) Consolas, monospace; }",
      ),
    ).toEqual([]);
  });
});

describe("var() and @media", () => {
  it('every var(--x) is declared in CSS or set as a "--x" string in TS', () => {
    const declared = new Set<string>();
    for (const file of cssFiles) for (const n of declaredIn(read(file))) declared.add(n);
    for (const file of codeFiles) {
      for (const m of read(file).matchAll(/["'`](--[\w-]+)["'`]/g)) declared.add(m[1] as string);
    }
    const missing: string[] = [];
    const use = /var\(\s*(--[\w-]+)/g;
    const check = (file: string, text: string) => {
      for (const m of text.matchAll(use)) {
        if (!declared.has(m[1] as string)) missing.push(`${rel(file)}: ${m[1]}`);
      }
    };
    for (const file of cssFiles) check(file, stripComments(read(file)));
    for (const file of codeFiles) for (const s of codeStrings(read(file))) check(file, s);
    expect(missing).toEqual([]);
  });

  it("every @media length is a --viewport-* value", () => {
    const viewports = new Set(
      [
        ...read(path.join(TOKENS, "viewports.css")).matchAll(/--viewport-[\w-]+\s*:\s*([^;]+);/g),
      ].map((m) => (m[1] as string).trim()),
    );
    expect(viewports.size).toBe(7);
    const bad: string[] = [];
    for (const file of cssFiles) {
      for (const m of stripComments(read(file)).matchAll(/@media([^{]+)\{/g)) {
        for (const len of (m[1] as string).matchAll(/\d*\.?\d+(?:rem|em|px)/g)) {
          if (!viewports.has(len[0])) bad.push(`${rel(file)}: @media${m[1]}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

/** The selectors with `:hover` that no `(hover: hover)` query holds: they stay on after a tap (T55).
 * `:is(:hover, :focus-within)` is the contents' lines, which a touch screen never shows. */
function stickyHovers(css: string): string[] {
  const open: string[] = [];
  const bad: string[] = [];
  const text = stripComments(css).replaceAll(":is(:hover, :focus-within)", "");
  for (const m of text.matchAll(/([^{};]*)\{|\}/g)) {
    if (m[1] === undefined) {
      open.pop();
      continue;
    }
    if (m[1].includes(":hover") && !open.some((q) => q.includes("(hover: hover)")))
      bad.push(m[1].trim().replace(/\s+/g, " "));
    open.push(m[1]);
  }
  return bad;
}

describe("hover", () => {
  it("is found outside its query, also in another one", () => {
    expect(stickyHovers(".a:hover { x: y; }")).toEqual([".a:hover"]);
    expect(stickyHovers("@media print { .a { x: y; } .b:hover { x: y; } }")).toEqual([".b:hover"]);
    expect(stickyHovers("@media (hover: hover) { @media print { .a:hover { x: y; } } }")).toEqual(
      [],
    );
  });

  it("is for a mouse only", () => {
    const bad = cssFiles.flatMap((file) =>
      stickyHovers(read(file)).map((selector) => `${rel(file)}: ${selector}`),
    );
    expect(bad).toEqual([]);
  });
});
