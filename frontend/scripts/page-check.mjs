// Checks pages of the running site in a real browser, at several widths, and saves a picture of each.
// Usage: node scripts/page-check.mjs [--widths=390,1280] [--out=<folder>] [--scale=1] [--status=200] <path>...
//   env: WEB_URL (default http://localhost:3000; not 127.0.0.1, where `next dev` blocks its scripts)
//   e.g. node scripts/page-check.mjs --out=C:/tmp/shots home football/seasons/2021-22 players/12
//   ("home" is /; no first slash, because Git Bash turns "/x" into a Windows path)
// Per page and width: HTTP status, errors in the page, sideways scroll, and basic accessibility
// (names of links, buttons, fields and pictures; repeated ids; one h1). Not a full audit: axe is T17.
// Exit code: 0 all pass, 1 a check failed, 2 wrong usage.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { openBrowser } from "./browser.mjs";

const DEFAULT_WIDTHS = [390, 1280];
/** Pages open at once: the dev server renders each request, so more is not faster. */
const AT_ONCE = 4;
/** The accessibility roles that say nothing to a screen reader without a name. */
const NEED_A_NAME = new Set([
  "link",
  "button",
  "image",
  "img",
  "textbox",
  "searchbox",
  "combobox",
  "checkbox",
  "radio",
  "tab",
  "dialog",
]);

export function parseArgs(args) {
  const options = { widths: DEFAULT_WIDTHS, out: null, scale: 1, status: 200, paths: [] };
  for (const arg of args) {
    const [, name, value] = arg.match(/^--([a-z]+)=(.+)$/) ?? [];
    if (name === "widths") options.widths = value.split(",").map(Number);
    else if (name === "out") options.out = value;
    else if (name === "scale") options.scale = Number(value);
    else if (name === "status") options.status = Number(value);
    else if (/^(-|[A-Za-z]:)/.test(arg)) {
      // Git Bash turns "/players/12" into "C:/Program Files/Git/players/12".
      const hint = arg.startsWith("-") ? "" : " (in Git Bash leave out the first slash)";
      throw new Error(`not a page path or an option: ${arg}${hint}`);
    } else options.paths.push(arg === "home" ? "/" : `/${arg.replace(/^\//, "")}`);
  }
  if (options.paths.length === 0) throw new Error("name at least one page, e.g. players/12");
  const { widths, scale, status } = options;
  if (![...widths, scale, status].every((number) => number > 0)) {
    throw new Error("--widths, --scale and --status take positive numbers");
  }
  return options;
}

/** A file name for a page's picture: "/" is "home". */
export function shotName(pagePath, width) {
  const name = pagePath.replace(/[^\p{L}\p{N}-]+/gu, "_").replace(/^_+|_+$/g, "");
  return `${name || "home"}-${width}.png`;
}

/** Roles in the browser's accessibility tree that need a name and have none, counted by role. */
export function namelessRoles(nodes) {
  const counts = {};
  for (const node of nodes) {
    const role = node.role?.value;
    if (node.ignored || !NEED_A_NAME.has(role) || node.name?.value?.trim()) continue;
    counts[role] = (counts[role] ?? 0) + 1;
  }
  return counts;
}

/** The problems of one page at one width, as lines; none is a pass. */
export function problems({ status, expected, errors, facts, nameless }) {
  const lines = [];
  if (status !== expected) lines.push(`status ${status}, expected ${expected}`);
  if (facts.scrollWidth > facts.clientWidth) {
    const by = facts.scrollWidth - facts.clientWidth;
    lines.push(`scrolls sideways by ${by}px${facts.widest ? `: ${facts.widest}` : ""}`);
  }
  if (facts.headings !== 1) lines.push(`${facts.headings} h1 headings, expected 1`);
  if (facts.repeatedIds.length > 0) lines.push(`repeated ids: ${facts.repeatedIds.join(", ")}`);
  for (const [role, count] of Object.entries(nameless)) lines.push(`${count} ${role} with no name`);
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
  const tab = await browser.tab({ width, scale: options.scale });
  try {
    const status = await tab.go(new URL(pagePath, web).href);
    // `next dev` adds its own badge, with a picture that has no name: not our page.
    await tab.ev('document.querySelectorAll("nextjs-portal").forEach((badge) => badge.remove())');
    const facts = await tab.ev(`(${readFacts})()`);
    const { nodes } = await tab.call("Accessibility.getFullAXTree");
    if (options.out) {
      await tab.shot(path.join(options.out, shotName(pagePath, width)), { full: true });
    }
    // The page asked for a 404 or 503: the browser logs that status itself.
    return problems({
      status,
      expected: options.status,
      errors: tab.errors(),
      facts,
      nameless: namelessRoles(nodes),
    });
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  } finally {
    await tab.close();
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
  const web = process.env.WEB_URL ?? "http://localhost:3000";
  if (options.out) mkdirSync(options.out, { recursive: true });
  const jobs = options.paths.flatMap((pagePath) =>
    options.widths.map((width) => ({ pagePath, width })),
  );
  const results = new Map();
  const queue = [...jobs];
  const browser = await openBrowser();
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
