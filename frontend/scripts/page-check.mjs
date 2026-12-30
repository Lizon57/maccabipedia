// Checks pages of the running site in a real browser, at several widths, and saves a picture of each.
// Usage: node scripts/page-check.mjs [--widths=390,1280] [--out=<folder>] [--scale=1] [--status=200]
//          [--max-kb=N] <path>...
//   env: WEB_URL (default our own server, http://localhost:3100; not 127.0.0.1, where `next dev`
//   blocks its scripts)
//   e.g. node scripts/page-check.mjs --out=C:/tmp/shots home football/seasons/2021-22 players/12
//   ("home" is /; no first slash, because Git Bash turns "/x" into a Windows path)
// Per page and width: HTTP status, axe, and the rules of `sound-page.mjs` (errors and failed requests,
// sideways scroll, one visible h1, repeated ids, links to "#"). `--max-kb=N` also fails a page whose HTML is over N KB gzipped (T18's page budget).
// It looks at any running site (the owner's committed data); the browser tests (`pnpm e2e`) are
// the guard on the sample. Speed is `page-speed.mjs`. Runs in the installed Chrome through Playwright, never a download.
// Exit code: 0 all pass, 1 a check failed, 2 wrong usage.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";
import { gzipKb, pagePath } from "./page-text.mjs";
import { AXE_TAGS, factLines, readFacts, screenOptions, watchErrors } from "./sound-page.mjs";
import { pagesAtOnce, webUrl } from "./web-url.mjs";

const DEFAULT_WIDTHS = [390, 1280];
/** Pages open at once: the dev server renders each request, so more is not faster. */
const AT_ONCE = 4;

export function parseArgs(args) {
  const options = {
    widths: DEFAULT_WIDTHS,
    out: null,
    scale: 1,
    status: 200,
    maxKb: null,
    paths: [],
  };
  for (const arg of args) {
    const [, name, value] = arg.match(/^--([a-z-]+)=(.+)$/) ?? [];
    if (name === "widths") options.widths = value.split(",").map(Number);
    else if (name === "out") options.out = value;
    else if (name === "scale") options.scale = Number(value);
    else if (name === "status") options.status = Number(value);
    else if (name === "max-kb") options.maxKb = Number(value);
    else options.paths.push(pagePath(arg));
  }
  if (options.paths.length === 0) throw new Error("name at least one page, e.g. players/12");
  const { widths, scale, status, maxKb } = options;
  if (![...widths, scale, status, ...(maxKb === null ? [] : [maxKb])].every((n) => n > 0)) {
    throw new Error("--widths, --scale, --status and --max-kb take positive numbers");
  }
  return options;
}

/** A file name for a page's picture: "/" is "home". */
export function shotName(pagePath, width) {
  const name = pagePath.replace(/[^\p{L}\p{N}-]+/gu, "_").replace(/^_+|_+$/g, "");
  return `${name || "home"}-${width}.png`;
}

/** A violation of axe as one line: its rule, how many places, the first one. */
export function axeLine(violation) {
  const first = violation.nodes[0]?.target?.join(" ") ?? "";
  return `axe ${violation.id}: ${violation.nodes.length} place(s), first ${first}`.slice(0, 300);
}

/** The problems of one page at one width, as lines; none is a pass. */
export function problems({ status, expected, errors, facts, axe, kb, maxKb }) {
  const lines = [];
  if (status !== expected) lines.push(`status ${status}, expected ${expected}`);
  lines.push(...factLines(facts));
  for (const line of axe) lines.push(line);
  if (maxKb !== null && kb > maxKb) lines.push(`HTML is ${kb} KB gzipped, over --max-kb=${maxKb}`);
  lines.push(...new Set(errors));
  return lines;
}

async function checkPage(browser, web, options, { pagePath, width }) {
  const context = await browser.newContext({
    ...screenOptions(width),
    deviceScaleFactor: options.scale,
  });
  const page = await context.newPage();
  // The page may be asked for as a 404 or 503 (`--status`): its own answer is not an error.
  const errors = watchErrors(page, { ownStatus: true });
  try {
    const response = await page.goto(new URL(pagePath, web).href, { timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    // `next dev` adds its own badge, with a picture that has no name: not our page.
    await page.evaluate(() => {
      for (const badge of document.querySelectorAll("nextjs-portal")) badge.remove();
    });
    const facts = await page.evaluate(readFacts);
    const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    const kb = gzipKb((await response?.text()) ?? "");
    if (options.out) {
      await page.screenshot({
        path: path.join(options.out, shotName(pagePath, width)),
        fullPage: true,
      });
    }
    return problems({
      status: response?.status() ?? 0,
      expected: options.status,
      errors: errors(),
      facts,
      axe: violations.map(axeLine),
      kb,
      maxKb: options.maxKb,
    });
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  } finally {
    await context.close();
  }
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  const web = webUrl();
  if (options.out) mkdirSync(options.out, { recursive: true });
  const jobs = options.paths.flatMap((pagePath) =>
    options.widths.map((width) => ({ pagePath, width })),
  );
  const results = new Map();
  const queue = [...jobs];
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await Promise.all(
      Array.from({ length: pagesAtOnce(web, AT_ONCE) }, async () => {
        for (let job = queue.shift(); job; job = queue.shift()) {
          results.set(job, await checkPage(browser, web, options, job));
        }
      }),
    );
  } finally {
    await browser.close();
  }
  let failed = 0;
  for (const job of jobs) {
    const lines = results.get(job);
    if (lines.length > 0) failed++;
    console.log(`${lines.length > 0 ? "FAIL" : "ok  "} ${job.pagePath} at ${job.width}`);
    for (const line of lines) console.log(`       ${line}`);
  }
  console.log(`${jobs.length - failed} of ${jobs.length} passed (${web})`);
  if (options.out) console.log(`pictures in ${path.resolve(options.out)}`);
  return failed > 0 ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main();
}
