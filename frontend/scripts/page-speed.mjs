// The speed check (T76): opens each page of `page-limits.mjs` on a slow phone, twice in one browser
// context (empty cache, then again), and prints per visit: largest contentful paint, blocking time,
// KB over the wire and requests. A first visit over its KB or request limit fails; times are only
// printed, because they jump between runs and machines. Started by `page-check.mjs --speed`.
import { gzipSync } from "node:zlib";
import { chromium } from "@playwright/test";

/** A slow phone: Chrome's own throttling through the DevTools protocol, one page at a time. */
export const PHONE = {
  width: 390,
  height: 844,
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

/** The size of a page's HTML once gzipped, in KB (1 KB = 1024 bytes), to one decimal. */
export function gzipKb(html) {
  return Math.round((gzipSync(Buffer.from(html, "utf8")).length / 1024) * 10) / 10;
}

/** Next's own prefetch of a linked page asks for its flight data with `_rsc`: not the page's load. */
export function isPrefetch(url) {
  return /[?&]_rsc=/.test(url);
}

/** Bytes to KB, one decimal. */
export const toKb = (bytes) => Math.round((bytes / 1024) * 10) / 10;

/** Blocking time: the part of each long task over 50 ms, summed. */
export function blockingTime(durations) {
  return Math.round(durations.reduce((sum, ms) => sum + Math.max(0, ms - LONG_TASK_MS), 0));
}

/** Runs before the page's own scripts: collects the largest paint (and its element) and the long tasks. */
function installObservers() {
  const found = { lcp: null, lcpElement: null, tasks: [] };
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

/** Waits for a silent network; false when the visit was cut at the limit, still busy. */
async function untilQuiet(state) {
  const start = Date.now();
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
  const quiet = await untilQuiet(state);
  const found = await page.evaluate(() => ({
    ...window.__speed,
    byte: Math.round(performance.getEntriesByType("navigation")[0]?.responseStart ?? 0),
    paint: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
  }));
  const requests = [...seen.values()];
  const own = requests.filter((request) => !request.prefetch);
  const prefetched = requests.filter((request) => request.prefetch);
  return {
    status: response?.status() ?? 0,
    quiet,
    lcp: found.lcp === null ? null : Math.round(found.lcp),
    lcpElement: found.lcpElement,
    byte: found.byte,
    paint: found.paint,
    blocking: blockingTime(found.tasks),
    kb: toKb(own.reduce((sum, request) => sum + request.bytes, 0)),
    requests: own.filter((request) => !request.cached).length,
    prefetches: prefetched.length,
    prefetchKb: toKb(prefetched.reduce((sum, request) => sum + request.bytes, 0)),
    html,
  };
}

/** One page: first visit with an empty cache, then the repeat visit in the same context. */
export async function measurePage(browser, url) {
  const context = await browser.newContext({
    viewport: { width: PHONE.width, height: PHONE.height },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await context.addInitScript(installObservers);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: PHONE.latencyMs,
      downloadThroughput: PHONE.downBitsPerSecond / 8,
      uploadThroughput: PHONE.upBitsPerSecond / 8,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: PHONE.cpuSlowdown });
    const first = await visit(page, cdp, url);
    const repeat = await visit(page, cdp, url);
    return { first, repeat };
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

const cell = (value, unit = "") => (value === null ? "-" : `${value}${unit}`);

function visitText(visitResult) {
  const { lcp, blocking, kb, requests, prefetches, quiet, lcpElement, byte, paint } = visitResult;
  const extra = prefetches > 0 ? ` (+${prefetches} prefetch)` : "";
  const busy = quiet ? "" : " NOT QUIET (cut at the limit)";
  const timing =
    byte === undefined ? "" : ` [byte ${byte} ms, paint ${paint} ms, largest ${lcpElement ?? "-"}]`;
  return `LCP ${cell(lcp, " ms")}, block ${blocking} ms, ${kb} KB, ${requests} req${extra}${timing}${busy}`;
}

/** The report of one page, as lines. */
export function reportLines(page, result, failures) {
  const budget = page.budgetKb ? ` (budget ${page.budgetKb})` : "";
  const lines = [
    `${failures.length > 0 ? "FAIL" : "ok  "} ${page.path}  html ${result.first.html} KB gzipped${budget}`,
    `       first  ${visitText(result.first)}`,
    `       repeat ${visitText(result.repeat)}`,
  ];
  for (const line of failures) lines.push(`       ${line}`);
  return lines;
}

/** Measures the pages one at a time and prints them. Returns the exit code: 1 when a limit is passed. */
export async function runSpeed({ web, pages }) {
  const browser = await chromium.launch({ channel: "chrome" });
  const started = Date.now();
  let failed = 0;
  console.log(
    `phone ${PHONE.width}px, CPU ${PHONE.cpuSlowdown}x slower, ${PHONE.downBitsPerSecond / 1e6} Mbps down, ${PHONE.upBitsPerSecond / 1e3} Kbps up, ${PHONE.latencyMs} ms delay`,
  );
  try {
    for (const page of pages) {
      let lines;
      try {
        const result = await measurePage(browser, new URL(page.path, web).href);
        const failures = [
          ...(result.first.status === 200 ? [] : [`status ${result.first.status}, expected 200`]),
          ...(result.first.quiet && result.repeat.quiet
            ? []
            : ["the network never got quiet: not measured"]),
          ...overLimits(result.first, page),
        ];
        if (failures.length > 0) failed += 1;
        lines = reportLines(page, result, failures);
      } catch (error) {
        failed += 1;
        lines = [`FAIL ${page.path}`, `       ${error instanceof Error ? error.message : error}`];
      }
      for (const line of lines) console.log(line);
    }
  } finally {
    await browser.close();
  }
  console.log(
    `${pages.length - failed} of ${pages.length} pages within limits, ${Math.round((Date.now() - started) / 1000)} s (${web})`,
  );
  return failed > 0 ? 1 : 0;
}
