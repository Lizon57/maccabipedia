import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// CSS class names are kebab-case (docs/conventions.md, T25). Three checks: every class selector in
// src/**/*.css is kebab-case; every literal key of `styles` in a .tsx is a class of the module it
// imports (a missed rename is `undefined`, with no type error); every literal className="..." is a
// class in globals.css.

const SRC = path.join(import.meta.dirname, "..");
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

const read = (file: string) => readFileSync(file, "utf8");
const rel = (file: string) => path.relative(SRC, file).replaceAll("\\", "/");

function walk(dir: string, ext: RegExp): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, ext));
    else if (ext.test(entry.name)) out.push(full);
  }
  return out;
}

const stripBlockComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "");

/** Class names used in the selectors of a CSS text, in order, with repeats. */
function classSelectors(css: string): string[] {
  const text = stripBlockComments(css)
    .replace(/url\([^)]*\)/gi, "url()")
    .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""');
  const names: string[] = [];
  let prelude = "";
  for (const ch of text) {
    if (ch === "{") {
      // `@media (min-width: 47.5rem)` and other at-rules hold no class selector.
      if (!prelude.trimStart().startsWith("@")) {
        for (const m of prelude.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) names.push(m[1] as string);
      }
      prelude = "";
    } else if (ch === "}" || ch === ";") {
      prelude = "";
    } else {
      prelude += ch;
    }
  }
  return names;
}

describe("classSelectors", () => {
  it("finds classes in selectors, nested ones and pseudo selectors", () => {
    expect(classSelectors(".a, .b-c > .d { color: x }")).toEqual(["a", "b-c", "d"]);
    expect(classSelectors(".a:not(.b) { x: y } .c::before { x: y } .d { &.e { x: y } }")).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
    expect(classSelectors(".fooBar { x: y }")).toEqual(["fooBar"]);
  });

  it("skips comments, url(), numbers and at-rule preludes", () => {
    expect(classSelectors("/* site-nav.module.css has .fooBar { } */ .a { x: y }")).toEqual(["a"]);
    expect(classSelectors(".a { background: url(a.svg); margin: .5rem; padding: .25em }")).toEqual([
      "a",
    ]);
    expect(
      classSelectors("@media (min-width: 47.5rem) { .a { margin: .5rem } } .b { x: .5rem }"),
    ).toEqual(["a", "b"]);
    expect(classSelectors('[data-x="a.b"] { x: y }')).toEqual([]);
  });

  it("checks the kebab pattern", () => {
    for (const ok of ["card", "crumb-link", "line1", "a-b-c", "col2-wide"]) {
      expect(ok).toMatch(KEBAB);
    }
    for (const bad of ["fooBar", "foo_bar", "Foo", "foo--bar", "-foo", "foo-", "1a"]) {
      expect(bad).not.toMatch(KEBAB);
    }
  });
});

const cssFiles = walk(SRC, /\.css$/);
const tsxFiles = walk(SRC, /\.tsx$/).filter((f) => !/\.test\.tsx$/.test(f));

describe("class names in CSS", () => {
  it("every class selector is kebab-case", () => {
    const bad: string[] = [];
    for (const file of cssFiles) {
      for (const name of new Set(classSelectors(read(file)))) {
        if (!KEBAB.test(name)) bad.push(`${rel(file)}: .${name}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

/** TS/TSX text without comments (strings that look like comments are not a concern here). */
// A `//` counts as a comment when it starts the line or follows whitespace (so `http://` stays).
const stripTsComments = (text: string) => stripBlockComments(text).replace(/(^|\s)\/\/.*$/gm, "$1");

const codeFiles = walk(SRC, /\.tsx?$/).filter((f) => !/\.test\.tsx?$/.test(f));

describe("class names in TSX", () => {
  it('a .module.css is only imported as `import styles from "./x.module.css"`', () => {
    const bad: string[] = [];
    for (const file of codeFiles) {
      const code = stripTsComments(read(file));
      const any = [...code.matchAll(/["'`]([^"'`\n]*\.module\.css)["'`]/g)].map((m) => m[1]);
      const plain = [...code.matchAll(/import\s+styles\s+from\s+"(\.\/[\w.-]+\.module\.css)"/g)];
      if (any.length !== plain.length || (any.length > 0 && !/\.tsx$/.test(file)))
        bad.push(`${rel(file)}: unusual import of ${any.join(", ")}`);
    }
    expect(bad).toEqual([]);
  });

  it("every literal key of `styles` is a class of its module", () => {
    const bad: string[] = [];
    let imports = 0;
    for (const file of tsxFiles) {
      const code = stripTsComments(read(file));
      const found = [...code.matchAll(/import\s+(\w+)\s+from\s+"(\.\/[\w.-]+\.module\.css)"/g)];
      if (found.length === 0) continue;
      imports += found.length;
      if (found.length > 1) bad.push(`${rel(file)}: imports more than one module`);
      for (const [, binding, spec] of found) {
        if (binding !== "styles") {
          bad.push(`${rel(file)}: imports ${spec} as ${binding}, not styles`);
          continue;
        }
        const classes = new Set(
          classSelectors(read(path.join(path.dirname(file), spec as string))),
        );
        const keys = new Set([
          ...[...code.matchAll(/\bstyles\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1] as string),
          ...[...code.matchAll(/\bstyles\[\s*(["'])([^"']+)\1\s*\]/g)].map((m) => m[2] as string),
        ]);
        for (const key of keys) {
          if (!classes.has(key))
            bad.push(`${rel(file)}: styles key "${key}" is not a class of ${spec}`);
        }
      }
    }
    expect(imports).toBeGreaterThan(10); // the scan found the modules
    expect(bad).toEqual([]);
  });

  it('every literal className="..." is a class in globals.css', () => {
    const globals = new Set(classSelectors(read(path.join(SRC, "app/globals.css"))));
    const bad: string[] = [];
    for (const file of tsxFiles) {
      for (const m of stripTsComments(read(file)).matchAll(/className="([^"]*)"/g)) {
        for (const token of (m[1] as string).split(/\s+/).filter(Boolean)) {
          if (!globals.has(token))
            bad.push(`${rel(file)}: className "${token}" is not in globals.css`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
