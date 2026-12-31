// The speed check (T76): opens each page of `page-limits.mjs` on a slow phone, twice in one browser
// context (empty cache, then again), and prints per visit: largest contentful paint, blocking time,
// layout shift, KB over the wire and requests; per page, how long the server takes unthrottled. A
// first visit over its KB or request limit fails, and either visit over the shift limit. Times are
// only printed, because they jump between runs and machines, but a largest paint so late that a
// second measurement says so too: a late page, or one that never got quiet, is measured again after
// all the others (one passing delay must not fail both), and only the second result counts. The KB and request limits are of our own host: what comes from
// another one (the pictures, T53) is printed beside them, so the limits hold with and without it.
// Usage: node scripts/page-speed.mjs [--count] [<path>...]   (`pnpm speed`); no names = the list of
//          page-limits.mjs, then season-size.mjs (every season page under its KB)
//        --count (`pnpm counts`, GitHub on every push, T168): KB and requests of a first visit only,
//          with no slow phone and no times
//   env: WEB_URL (default the built site, http://localhost:3300, which `pnpm dev --low-memory` keeps up)
// Exit code: 0 all within limits, 1 a limit is passed, 2 wrong usage or no built site.
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { LCP_LIMIT_MS, PAGES, SHIFT_LIMIT } from "./page-limits.mjs";
import { gzipKb, pagePath } from "./page-text.mjs";
import { runSeasonSize } from "./season-size.mjs";
import { BUILT_WEB, notMeasurable, webUrl } from "./web-url.mjs";

/** A slow phone: Chrome's own throttling through the DevTools protocol, one page at a time. */
export const PHONE = {
  width: 390,
  height: 844,
  // Nearly every phone is sharp: it asks for the wide pictures.
  deviceScaleFactor: 3,
  cpuSlowdown: 4,
  downBitsPerSecond: 1_600_000,
  upBitsPerSecond: 750_000,
  latencyMs: 150,
};
/** The network must be silent this long before a visit counts as done (late pictures, slides). */
const QUIET_MS = 800;
/** A visit that never gets quiet (a poll, a stuck request) is cut here and measured as it is. */
const VISIT_LIMIT_MS = 25_000;
/** A task over this long blocks the page; only the part above it is counted. */
const LONG_TASK_MS = 50;

/** Next's own prefetch of a linked page asks for its flight data with `_rsc`: not the page's load. */
export function isPrefetch(url) {
  return /[?&]_rsc=/.test(url);
}

/** True for a request to another host than the page's: the pictures' storage (T53). */
export function isOutside(url, pageUrl) {
  return /^https?:/.test(url) && new URL(url).origin !== new URL(pageUrl).origin;
}

/** Bytes to KB, one decimal. */
export const toKb = (bytes) => Math.round((bytes / 1024) * 10) / 10;

/** Blocking time: the part of each long task over 50 ms, summed. */
export function blockingTime(durations) {
  return Math.round(durations.reduce((sum, ms) => sum + Math.max(0, ms - LONG_TASK_MS), 0));
}

/** Runs before the page's own scripts: collects the largest paint (and its element), the long tasks
 * and the layout shifts. */
function installObservers() {
  const found = { lcp: null, lcpElement: null, tasks: [], shift: 0 };
  window.__speed = found;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      found.lcp = entry.startTime;
      const element = entry.element;
      found.lcpElement = element
        ? `${element.tagName.toLowerCase()}${typeof element.className === "string" && element.className ? `.${element.className.split(" ")[0]}` : ""}`
        : null;
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) found.tasks.push(entry.duration);
  }).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) found.shift += entry.value;
    }
  }).observe({ type: "layout-shift", buffered: true });
}

/** Counts the requests of one visit from the protocol's events. */
function watchNetwork(cdp) {
  const seen = new Map();
  const state = { inFlight: 0, lastBusy: Date.now() };
  cdp.on("Network.requestWillBeSent", (event) => {
    if (seen.has(event.requestId)) return; // a redirect repeats the id
    seen.set(event.requestId, {
      url: event.request.url,
      prefetch: isPrefetch(event.request.url),
      cached: false,
      bytes: 0,
    });
    state.inFlight += 1;
  });
  // A file the browser kept answers without a request: it is not counted as one.
  cdp.on("Network.requestServedFromCache", (event) => {
    const request = seen.get(event.requestId);
    if (request) request.cached = true;
  });
  cdp.on("Network.responseReceived", (event) => {
    const request = seen.get(event.requestId);
    if (request && event.response.fromDiskCache) request.cached = true;
  });
  const done = (event, bytes) => {
    const request = seen.get(event.requestId);
    if (!request || request.done) return;
    request.done = true;
    request.bytes = bytes;
    state.inFlight -= 1;
    state.lastBusy = Date.now();
  };
  cdp.on("Network.loadingFinished", (event) => done(event, event.encodedDataLength));
  cdp.on("Network.loadingFailed", (event) => done(event, 0));
  return { seen, state };
}

/** Waits until the page's scripts run (a slow phone may be silent before them, and a banner asks for
 * its next photo only then) and the network is silent; false when the visit was cut at the limit. */
async function untilQuiet(page, state) {
  const start = Date.now();
  const running = await page
    .waitForSelector("html[data-hydrated]", { state: "attached", timeout: VISIT_LIMIT_MS })
    .then(
      () => true,
      () => false,
    );
  if (!running) return false;
  state.lastBusy = Date.now();
  while (Date.now() - start < VISIT_LIMIT_MS) {
    if (state.inFlight <= 0 && Date.now() - state.lastBusy >= QUIET_MS) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

async function visit(page, cdp, url) {
  const { seen, state } = watchNetwork(cdp);
  const response = await page.goto(url, { waitUntil: "load", timeout: 60_000 });
  const html = gzipKb((await response?.text().catch(() => "")) ?? "");
  const quiet = await untilQuiet(page, state);
  const found = await page.evaluate(() => ({
    ...window.__speed,
    byte: Math.round(performance.getEntriesByType("navigation")[0]?.responseStart ?? 0),
    paint: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
  }));
  const requests = [...seen.values()];
  const loaded = requests.filter((request) => !request.prefetch);
  const own = loaded.filter((request) => !isOutside(request.url, url));
  const outside = loaded.filter((request) => isOutside(request.url, url));
  const prefetched = requests.filter((request) => request.prefetch);
  return {
    status: response?.status() ?? 0,
    quiet,
    lcp: found.lcp === null ? null : Math.round(found.lcp),
    lcpElement: found.lcpElement,
    byte: found.byte,
    paint: found.paint,
    blocking: blockingTime(found.tasks),
    shift: Math.round(found.shift * 1000) / 1000,
    kb: toKb(own.reduce((sum, request) => sum + request.bytes, 0)),
    requests: own.filter((request) => !request.cached).length,
    outsideKb: toKb(outside.reduce((sum, request) => sum + request.bytes, 0)),
    prefetches: prefetched.length,
    prefetchKb: toKb(prefetched.reduce((sum, request) => sum + request.bytes, 0)),
    html,
  };
}

/** How long the server itself takes to send the whole page, in ms: asked twice with no throttling,
 * the second time from what the web server has kept. */
async function serverTimes(url) {
  const times = [];
  for (let ask = 0; ask < 2; ask += 1) {
    const start = performance.now();
    await (await fetch(url)).arrayBuffer();
    times.push(Math.round(performance.now() - start));
  }
  return times;
}

/** One page: first visit with an empty cache, then the repeat visit in the same context; with `count`
 * the first alone, at full speed. */
export async function measurePage(browser, url, { count = false } = {}) {
  const server = count ? null : await serverTimes(url);
  const context = await browser.newContext({
    viewport: { width: PHONE.width, height: PHONE.height },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: PHONE.deviceScaleFactor,
  });
  try {
    await context.addInitScript(installObservers);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    if (count) return { first: await visit(page, cdp, url) };
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: PHONE.latencyMs,
      downloadThroughput: PHONE.downBitsPerSecond / 8,
      uploadThroughput: PHONE.upBitsPerSecond / 8,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: PHONE.cpuSlowdown });
    const first = await visit(page, cdp, url);
    const repeat = await visit(page, cdp, url);
    return { server, first, repeat };
  } finally {
    await context.close();
  }
}

/** The lines of a first visit that pass its limits; none is a pass. A null limit is not checked;
 * `budgetKb` is the limit of the HTML. */
export function overLimits(first, limits) {
  const lines = [];
  if (limits.kb !== null && first.kb > limits.kb) {
    lines.push(`${first.kb} KB over the wire, limit ${limits.kb}`);
  }
  if (limits.requests !== null && first.requests > limits.requests) {
    lines.push(`${first.requests} requests, limit ${limits.requests}`);
  }
  if (limits.budgetKb && first.html > limits.budgetKb) {
    lines.push(`html ${first.html} KB gzipped, limit ${limits.budgetKb}`);
  }
  return lines;
}

/** The lines of the visits whose layout shifts more than the limit; none is a pass. */
export function overShift(first, repeat) {
  return Object.entries({ first, repeat })
    .filter(([, { shift }]) => shift > SHIFT_LIMIT)
    .map(([name, { shift }]) => `layout shift ${shift.toFixed(3)} (${name}), limit ${SHIFT_LIMIT}`);
}

/** True for a first visit whose largest paint is late enough to be measured again. */
export const isSlow = (first) => first.lcp > LCP_LIMIT_MS;

/** Why a page is measured again at the end, or null: late, or never quiet, may be noise. */
export function unsure({ first, repeat }) {
  if (first.status !== 200) return null;
  if (!first.quiet || !repeat.quiet) return "the network never got quiet";
  return isSlow(first) ? `LCP ${first.lcp} ms` : null;
}

/** Every line that fails a page. `before` is why it was measured again, on its second result only:
 * a late paint fails that one. */
export function pageFailures(page, { first, repeat }, before = null) {
  const late = before !== null && isSlow(first);
  return [
    ...notMeasured([first, repeat]),
    ...overLimits(first, page),
    ...overShift(first, repeat),
    ...(late ? [`LCP ${first.lcp} ms, limit ${LCP_LIMIT_MS} (before: ${before})`] : []),
  ];
}

/** Measures the pages in order, then the unsure ones once more, after all the others. `measure`
 * takes a page; `print` its lines. Returns how many pages failed. */
export async function measureInTurn(pages, measure, print) {
  const again = [];
  let failed = 0;
  const round = async (page, before) => {
    try {
      const result = await measure(page);
      const why = before === null ? unsure(result) : null;
      if (why !== null) {
        again.push([page, why]);
        print([`wait ${page.path}  ${why}: measured again at the end`]);
        return;
      }
      const failures = pageFailures(page, result, before);
      if (failures.length > 0) failed += 1;
      print(reportLines(page, result, failures));
    } catch (error) {
      failed += 1;
      print([`FAIL ${page.path}`, `       ${error instanceof Error ? error.message : error}`]);
    }
  };
  for (const page of pages) await round(page, null);
  for (const [page, before] of again) await round(page, before);
  return failed;
}

const cell = (value, unit = "") => (value === null ? "-" : `${value}${unit}`);

function visitText(visitResult) {
  const { lcp, blocking, shift, kb, requests, prefetches, quiet, lcpElement, byte, paint } =
    visitResult;
  const pictures = visitResult.outsideKb > 0 ? ` (+${visitResult.outsideKb} KB pictures)` : "";
  const extra = prefetches > 0 ? ` (+${prefetches} prefetch)` : "";
  const busy = quiet ? "" : " NOT QUIET (cut at the limit)";
  const timing =
    byte === undefined ? "" : ` [byte ${byte} ms, paint ${paint} ms, largest ${lcpElement ?? "-"}]`;
  const moved = shift === undefined ? "" : ` shift ${shift.toFixed(3)},`;
  return `LCP ${cell(lcp, " ms")}, block ${blocking} ms,${moved} ${kb} KB${pictures}, ${requests} req${extra}${timing}${busy}`;
}

/** The report of one page, as lines. */
export function reportLines(page, result, failures) {
  const budget = page.budgetKb ? ` (budget ${page.budgetKb})` : "";
  const server = result.server ? `, server ${result.server.join("/")} ms` : "";
  const lines = [
    `${failures.length > 0 ? "FAIL" : "ok  "} ${page.path}  html ${result.first.html} KB gzipped${budget}${server}`,
    `       first  ${visitText(result.first)}`,
    `       repeat ${visitText(result.repeat)}`,
  ];
  for (const line of failures) lines.push(`       ${line}`);
  return lines;
}

/** The lines of a first visit that make it no measurement at all. */
const notMeasured = (visits) => [
  ...(visits[0].status === 200 ? [] : [`status ${visits[0].status}, expected 200`]),
  ...(visits.every(({ quiet }) => quiet) ? [] : ["the network never got quiet: not measured"]),
];

/** The line of a page that was only counted, then what fails it. */
export function countLines(page, first, failures) {
  const of = (limit) => (limit === null ? "" : ` of ${limit}`);
  return [
    `${failures.length > 0 ? "FAIL" : "ok  "} ${page.path}  ${first.kb}${of(page.kb)} KB, ${first.requests}${of(page.requests)} requests, html ${first.html} KB`,
    ...failures.map((line) => `       ${line}`),
  ];
}

/** Counts the KB and requests of the pages and prints them. Returns the exit code. */
export async function runCount({ web, pages }) {
  const browser = await chromium.launch({ channel: "chrome" });
  let failed = 0;
  try {
    for (const page of pages) {
      const { first } = await measurePage(browser, new URL(page.path, web).href, { count: true });
      const failures = [...notMeasured([first]), ...overLimits(first, page)];
      if (failures.length > 0) failed += 1;
      for (const line of countLines(page, first, failures)) console.log(line);
    }
  } finally {
    await browser.close();
  }
  console.log(`${pages.length - failed} of ${pages.length} pages within limits (${web})`);
  return failed > 0 ? 1 : 0;
}

/** Measures the pages one at a time and prints them. Returns the exit code: 1 when a limit is passed. */
export async function runSpeed({ web, pages }) {
  const browser = await chromium.launch({ channel: "chrome" });
  const started = Date.now();
  let failed = 0;
  console.log(
    `phone ${PHONE.width}px at pixel ratio ${PHONE.deviceScaleFactor}, CPU ${PHONE.cpuSlowdown}x slower, ${PHONE.downBitsPerSecond / 1e6} Mbps down, ${PHONE.upBitsPerSecond / 1e3} Kbps up, ${PHONE.latencyMs} ms delay`,
  );
  try {
    failed = await measureInTurn(
      pages,
      (page) => measurePage(browser, new URL(page.path, web).href),
      (lines) => console.log(lines.join("\n")),
    );
  } finally {
    await browser.close();
  }
  console.log(
    `${pages.length - failed} of ${pages.length} pages within limits, ${Math.round((Date.now() - started) / 1000)} s (${web})`,
  );
  return failed > 0 ? 1 : 0;
}

/** The pages to measure: those named (with their limits, when listed), else the whole list. */
export function speedPages(paths) {
  if (paths.length === 0) return PAGES;
  return paths.map(
    (path) => PAGES.find((page) => page.path === path) ?? { path, kb: null, requests: null },
  );
}

async function main(args) {
  const count = args.includes("--count");
  let paths;
  try {
    paths = args.filter((arg) => arg !== "--count").map(pagePath);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  const web = webUrl(process.env, BUILT_WEB);
  const refused = await notMeasurable(web);
  if (refused) {
    console.error(refused);
    return 2;
  }
  const speed = await (count ? runCount : runSpeed)({ web, pages: speedPages(paths) });
  // The full run (no page named) ends with the size of every season page (T84).
  if (paths.length > 0) return speed;
  return (await runSeasonSize(web)) === 0 ? speed : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main(process.argv.slice(2));
}
