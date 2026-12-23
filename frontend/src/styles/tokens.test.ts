import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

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
];

const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "");
const read = (file: string) => readFileSync(file, "utf8");

function walk(dir: string, exts: RegExp): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.test(entry.name)) out.push(full);
  }
  return out;
}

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
    expect(viewports.size).toBe(5);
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
