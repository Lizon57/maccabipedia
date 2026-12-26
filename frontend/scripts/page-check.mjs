// Checks pages of the running site in a real browser, at several widths, and saves a picture of each.
// Usage: node scripts/page-check.mjs [--widths=390,1280] [--out=<folder>] [--scale=1] [--status=200]
//          [--max-kb=N] <path>...
//        node scripts/page-check.mjs --speed [<path>...]   the speed check (T76, `pnpm speed`): a slow phone,
//          first and repeat visit, LCP, blocking time, KB, requests; no names = the list of page-limits.mjs,
//          then season-size.mjs (every season page under its KB)
//   env: WEB_URL (default http://localhost:3000; not 127.0.0.1, where `next dev` blocks its scripts)
//   e.g. node scripts/page-check.mjs --out=C:/tmp/shots home football/seasons/2021-22 players/12
//   ("home" is /; no first slash, because Git Bash turns "/x" into a Windows path)
// Per page and width: HTTP status, errors in the page, sideways scroll, one h1, repeated ids, axe (WCAG 2.1
// A and AA). `--max-kb=N` also fails a page whose HTML is over N KB gzipped (T18's page budget).
// It looks at any running site (the owner's committed data); the browser tests (`pnpm e2e`) are
// the guard on the sample. Runs in the installed Chrome through Playwright, never a download.
// Exit code: 0 all pass, 1 a check failed, 2 wrong usage.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";
import { PAGES } from "./page-limits.mjs";
import { gzipKb, runSpeed } from "./page-speed.mjs";
import { runSeasonSize } from "./season-size.mjs";

export { gzipKb };

const DEFAULT_WIDTHS = [390, 1280];
/** Pages open at once: the dev server renders each request, so more is not faster. */
const AT_ONCE = 4;
/** Below this width a page is opened as on a phone (the content's switch, D80). */
const PHONE_BELOW = 768;
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

export function parseArgs(args) {
  const options = {
    widths: DEFAULT_WIDTHS,
    out: null,
    scale: 1,
    status: 200,
    maxKb: null,
    speed: false,
    paths: [],
  };
  for (const arg of args) {
    if (arg === "--speed") {
      options.speed = true;
      continue;
    }
    const [, name, value] = arg.match(/^--([a-z-]+)=(.+)$/) ?? [];
    if (name === "widths") options.widths = value.split(",").map(Number);
    else if (name === "out") options.out = value;
    else if (name === "scale") options.scale = Number(value);
    else if (name === "status") options.status = Number(value);
    else if (name === "max-kb") options.maxKb = Number(value);
    else if (/^(-|[A-Za-z]:)/.test(arg)) {
      // Git Bash turns "/players/12" into "C:/Program Files/Git/players/12".
      const hint = arg.startsWith("-") ? "" : " (in Git Bash leave out the first slash)";
      throw new Error(`not a page path or an option: ${arg}${hint}`);
    } else options.paths.push(arg === "home" ? "/" : `/${arg.replace(/^\//, "")}`);
  }
  if (options.paths.length === 0 && !options.speed)
    throw new Error("name at least one page, e.g. players/12");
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
  if (facts.scrollWidth > facts.clientWidth) {
    const by = facts.scrollWidth - facts.clientWidth;
    lines.push(`scrolls sideways by ${by}px${facts.widest ? `: ${facts.widest}` : ""}`);
  }
  if (facts.headings !== 1) lines.push(`${facts.headings} h1 headings, expected 1`);
  if (facts.repeatedIds.length > 0) lines.push(`repeated ids: ${facts.repeatedIds.join(", ")}`);
  for (const line of axe) lines.push(line);
  if (maxKb !== null && kb > maxKb) lines.push(`HTML is ${kb} KB gzipped, over --max-kb=${maxKb}`);
  for (const error of new Set(errors)) lines.push(`error: ${error.slice(0, 300)}`);
  return lines;
}

/** Runs in the page. Sideways scroll in RTL goes to the left, so both sides count. */
function readFacts() {
  const root = document.documentElement;
  const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
  const visible = [...document.querySelectorAll("h1")].filter((h1) => h1.checkVisibility());
  let widest = "";
  if (root.scrollWidth > root.clientWidth) {
    let most = 0;
    for (const element of document.querySelectorAll("body *")) {
      const box = element.getBoundingClientRect();
      const over = Math.max(-box.left, box.right - root.clientWidth);
      if (box.width > 0 && over > most) {
        most = over;
        widest = `${element.localName}.${element.getAttribute("class") ?? ""}`;
      }
    }
  }
  return {
    scrollWidth: root.scrollWidth,
    clientWidth: root.clientWidth,
    headings: visible.length,
    repeatedIds: [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))],
    widest,
  };
}

async function checkPage(browser, web, options, { pagePath, width }) {
  const phone = width < PHONE_BELOW;
  const context = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    deviceScaleFactor: options.scale,
    isMobile: phone,
    hasTouch: phone,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message.split("\n")[0]));
  page.on("console", (message) => {
    // A failed load is reported by its response below, with the address.
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      errors.push(message.text());
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && !response.url().endsWith("/favicon.ico")) {
      // The page asked for a 404 or 503: its own address is not an error.
      if (response.request().resourceType() !== "document") {
        errors.push(`${response.status()} ${response.url()}`);
      }
    }
  });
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
      errors,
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

/** The pages of `--speed`: those named (with their limits, when listed), else the whole list. */
export function speedPages(paths) {
  if (paths.length === 0) return PAGES;
  return paths.map(
    (path) => PAGES.find((page) => page.path === path) ?? { path, kb: null, requests: null },
  );
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  const web = process.env.WEB_URL ?? "http://localhost:3000";
  if (options.speed) {
    const speed = await runSpeed({ web, pages: speedPages(options.paths) });
    // The full run (no page named) ends with the size of every season page (T84).
    if (options.paths.length > 0) return speed;
    return (await runSeasonSize(web)) === 0 ? speed : 1;
  }
  if (options.out) mkdirSync(options.out, { recursive: true });
  const jobs = options.paths.flatMap((pagePath) =>
    options.widths.map((width) => ({ pagePath, width })),
  );
  const results = new Map();
  const queue = [...jobs];
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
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
