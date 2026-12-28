import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { walk } from "./source-files";

// Rules about the source that neither Biome nor the types hold: each is a row below, checked on
// every .ts and .tsx file in src (tests excluded), comments ignored.

const SRC = path.join(import.meta.dirname, "..");

/** Every whole answer of the API: what the functions that fetch one return. */
const ANSWERS = ["client", "browser"]
  .flatMap((name) =>
    [
      ...readFileSync(path.join(SRC, `lib/api/${name}.ts`), "utf8").matchAll(
        /\bPromise<([^<>]+)>/g,
      ),
    ].flatMap((match) => (match[1] ?? "").split("|").map((type) => type.trim())),
  )
  .filter((type) => /^[A-Z]\w+$/.test(type));

type Rule = {
  name: string;
  pattern: RegExp;
  /** Only files under this folder; every file when absent. */
  only?: string;
  /** Files (from src) that may break it. */
  allowed?: readonly string[];
  instead: string;
};

const RULES: readonly Rule[] = [
  {
    name: "new Date",
    pattern: /\bnew\s+Date\b/g,
    allowed: ["lib/log.ts"],
    instead: 'keep dates as YYYY-MM-DD strings; "today" is israelToday() (lib/today.ts) (D116)',
  },
  {
    name: "console",
    pattern: /\bconsole\s*\./g,
    allowed: ["lib/log.ts"],
    instead: "use log() from lib/log.ts (D148)",
  },
  {
    name: "lib imports components",
    pattern: /(?:\bfrom|\bimport)\s*\(?\s*["'](?:@\/|(?:\.\.\/)+)components[/"']/g,
    only: "lib/",
    instead: "move what is shared into lib/ (D91)",
  },
  {
    name: "a whole answer in a component",
    pattern: new RegExp(
      `\\bimport\\b[^;]*?\\{[^}]*\\b(?:${ANSWERS.join("|")})\\b[^}]*\\}\\s*from\\s*["'][^"']*lib/api/types["']`,
      "g",
    ),
    only: "components/",
    instead: "the route calls the page's xModel() and the view draws it (T129)",
  },
  {
    name: "all the API's types in a component",
    pattern: /\bimport\b[^;{]*?\*\s*as\b[^;]*?lib\/api\/types["']/g,
    only: "components/",
    instead: "import the small types by name (T129)",
  },
  {
    name: "a model built in a component",
    pattern: /(?<!\bfunction\s+)\b[a-z]\w*Model\(/g,
    only: "components/",
    instead: "build it in lib/ and take it as a prop (T129)",
  },
  {
    name: "next/image",
    pattern: /["']next\/(?:legacy\/)?image["']/g,
    instead: "use a plain <img> (D21)",
  },
  {
    name: "next/link",
    pattern: /["']next\/link["']/g,
    allowed: ["components/ui/links/site-link.tsx"],
    instead: "use SiteLink (components/ui/links/site-link.tsx): it never prefetches (T125)",
  },
  {
    name: "class template",
    // A template in `className={}`, or one anywhere that puts `styles` or a class prop in its text.
    pattern:
      /\bclassName\s*=\s*\{\s*`|\$\{[^{}`]*?(?:\bstyles\b|\b(?:className|\w+Class(?:Name)?)\b)/g,
    instead: "join class names with cx() from lib/cx.ts (D133)",
  },
];

/** The text without comments, its lines kept. Quoted strings are matched first, so a `//` or a
 * `/*` inside one is not taken for a comment. */
function stripComments(code: string): string {
  return code.replace(
    /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\*[\s\S]*?\*\/|(?<![^\s{};,()])\/\/.*/g,
    (match, quoted: string | undefined) => quoted ?? match.replace(/[^\n]/g, ""),
  );
}

/** One line per break of a rule in `code`, the content of `file` (a path from src). */
function breaks(file: string, code: string): string[] {
  const text = stripComments(code);
  return RULES.flatMap((rule) => {
    if (rule.only && !file.startsWith(rule.only)) return [];
    if (rule.allowed?.includes(file)) return [];
    const found = [...text.matchAll(rule.pattern)].map((match) => {
      const line = text.slice(0, match.index).split("\n").length;
      return `${file}:${line} ${rule.name}: ${rule.instead}`;
    });
    return [...new Set(found)];
  });
}

describe("breaks", () => {
  it.each([
    ["new Date", "lib/today.ts", "const d = new Date();"],
    ["console", "lib/x.ts", 'console.log("x");'],
    ["lib imports components", "lib/x.ts", 'import { A } from "@/components/ui/a";'],
    ["lib imports components", "lib/a/x.ts", 'import type { A } from "../../components/a";'],
    ["lib imports components", "lib/x.ts", 'const a = await import("@/components/a");'],
    [
      "a whole answer in a component",
      "components/a.tsx",
      'import type { Sport, SongPage } from "@/lib/api/types";',
    ],
    [
      "a whole answer in a component",
      "components/a.tsx",
      'import { type LeaderFull } from "../lib/api/types";',
    ],
    [
      "all the API's types in a component",
      "components/a.tsx",
      'import type * as Api from "@/lib/api/types";',
    ],
    ["a model built in a component", "components/a.tsx", "const m = songModel(song);"],
    ["next/image", "components/a.tsx", 'import Image from "next/image";'],
    ["next/link", "components/a.tsx", 'import Link from "next/link";'],
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the source a rule reads
    ["class template", "components/a.tsx", "<p className={`a ${b}`} />"],
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the source a rule reads
    ["class template", "components/a.tsx", "const c = on ? `${styles.a} ${styles.b}` : styles.a;"],
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the source a rule reads
    ["class template", "components/a.tsx", "const c = `a ${titleClass}`;"],
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the source a rule reads
    ["class template", "components/a.tsx", "const c = `${x} ${props.buttonClassName}`;"],
  ])("finds %s in %s", (name, file, code) => {
    expect(breaks(file, `// first line\n${code}`)).toEqual([
      expect.stringContaining(`${file}:2 ${name}: `),
    ]);
  });

  it("passes allowed files, comments and look-alikes", () => {
    expect(breaks("lib/log.ts", "console.log(new Date());")).toEqual([]);
    expect(breaks("lib/x.ts", "// new Date()\n/* console.log() */\nlog(); // console.x")).toEqual(
      [],
    );
    expect(breaks("components/a.tsx", 'import { B } from "@/components/b";')).toEqual([]);
    expect(breaks("lib/a/x.ts", 'import { c } from "./components";')).toEqual([]);
    expect(breaks("components/a.tsx", 'import type { SongRow } from "@/lib/api/types";')).toEqual(
      [],
    );
    expect(breaks("lib/x.ts", 'import type { SongPage } from "@/lib/api/types";')).toEqual([]);
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the source a rule reads
    expect(breaks("components/a.tsx", "<p className={cx(a, b)} id={`x-${y}`} />")).toEqual([]);
  });

  it("allows a template that builds a key of styles", () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the source a rule reads
    expect(breaks("components/a.tsx", "<p className={cx(styles[`part-${x}`], a)} />")).toEqual([]);
  });

  it("does not take a // or /* inside a string for a comment", () => {
    expect(breaks("lib/x.ts", 'const a = "image/*";\nconsole.log(a); /* */')).toHaveLength(1);
    expect(breaks("lib/x.ts", 'const u = "a //"; console.log(u);')).toHaveLength(1);
  });
});

describe("source rules", () => {
  it("know the API's whole answers", () => {
    expect(ANSWERS).toEqual(expect.arrayContaining(["GameDetail", "SongList", "LeaderFull"]));
    expect(ANSWERS).not.toContain("T");
  });

  it("hold in every file of src", () => {
    const files = walk(SRC, /\.tsx?$/).filter((file) => !/\.test\.tsx?$/.test(file));
    expect(files.length).toBeGreaterThan(100); // the scan found the sources
    const bad = files.flatMap((file) =>
      breaks(path.relative(SRC, file).replaceAll("\\", "/"), readFileSync(file, "utf8")),
    );
    expect(bad).toEqual([]);
  });
});
