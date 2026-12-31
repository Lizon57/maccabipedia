import { expect, it } from "vitest";
import { PAGES } from "./page-limits.mjs";
import {
  blockingTime,
  countLines,
  isOutside,
  isPrefetch,
  isSlow,
  measureInTurn,
  overLimits,
  overShift,
  reportLines,
  speedPages,
  toKb,
} from "./page-speed.mjs";

it("counts only the part of a task over 50 ms as blocking", () => {
  expect(blockingTime([20, 50, 51, 120])).toBe(1 + 70);
  expect(blockingTime([])).toBe(0);
});

it("tells Next's prefetch of a linked page from a request of the page", () => {
  expect(isPrefetch("http://x/football/games/1?_rsc=abc")).toBe(true);
  expect(isPrefetch("http://x/football/games/1")).toBe(false);
  expect(isPrefetch("http://x/_next/static/chunks/a.js")).toBe(false);
});

it("holds the limits against our own host: a picture from another one is apart", () => {
  const page = "http://localhost:3100/songs";
  expect(isOutside("https://pictures.test/songs/stills/a.jpg", page)).toBe(true);
  expect(isOutside("http://localhost:3100/_next/static/chunks/a.js", page)).toBe(false);
  expect(isOutside("data:image/svg+xml,x", page)).toBe(false);
  const visit = { kb: 250, outsideKb: 310.5, requests: 18, lcp: 900, blocking: 0, quiet: true };
  const lines = reportLines({ path: "/x" }, { first: { ...visit, html: 1 }, repeat: visit }, []);
  expect(lines[1]).toContain("250 KB (+310.5 KB pictures), 18 req");
});

it("writes bytes as KB with one decimal", () => {
  expect(toKb(1536)).toBe(1.5);
  expect(toKb(0)).toBe(0);
});

it("fails a first visit over its KB or request limit and never on time", () => {
  const first = { kb: 300, requests: 20, lcp: 99_999, blocking: 99_999 };
  expect(overLimits(first, { kb: 300, requests: 20 })).toEqual([]);
  expect(overLimits(first, { kb: 299.9, requests: 19 })).toHaveLength(2);
  expect(overLimits(first, { kb: null, requests: null })).toEqual([]);
});

it("fails a first visit whose HTML is over the page's HTML limit", () => {
  const first = { kb: 300, requests: 20, html: 40.1 };
  expect(overLimits(first, { kb: 300, requests: 20, budgetKb: 40 })).toHaveLength(1);
  expect(overLimits({ ...first, html: 40 }, { kb: 300, requests: 20, budgetKb: 40 })).toEqual([]);
  expect(overLimits(first, { kb: 300, requests: 20 })).toEqual([]);
});

it("prints a counted page beside its limits, and what fails it", () => {
  const first = { kb: 250, requests: 20, html: 12 };
  expect(countLines({ path: "/x", kb: 262, requests: 25 }, first, [])).toEqual([
    "ok   /x  250 of 262 KB, 20 of 25 requests, html 12 KB",
  ]);
  const unlisted = { path: "/x", kb: null, requests: null };
  expect(countLines(unlisted, first, ["status 500, expected 200"])).toEqual([
    "FAIL /x  250 KB, 20 requests, html 12 KB",
    "       status 500, expected 200",
  ]);
});

it("fails either visit whose layout shifts over the limit", () => {
  expect(overShift({ shift: 0.05 }, { shift: 0 })).toEqual([]);
  expect(overShift({ shift: 0.051 }, { shift: 0.2 })).toEqual([
    "layout shift 0.051 (first), limit 0.05",
    "layout shift 0.200 (repeat), limit 0.05",
  ]);
});

it("calls a largest paint late only over the limit", () => {
  expect(isSlow({ lcp: 4000 })).toBe(false);
  expect(isSlow({ lcp: null })).toBe(false);
  expect(isSlow({ lcp: 4001 })).toBe(true);
});

/** Runs a list of pages on made-up visits, each page's in turn, and tells what was asked and said. */
async function inTurn(results) {
  const good = { status: 200, quiet: true, lcp: 900, blocking: 0, shift: 0, kb: 1, requests: 1 };
  const asked = [];
  const printed = [];
  const failed = await measureInTurn(
    Object.keys(results).map((path) => ({ path, kb: 10, requests: 10 })),
    async ({ path }) => {
      asked.push(path);
      const next = results[path].shift();
      if (next instanceof Error) throw next;
      return { first: { ...good, html: 1, ...next }, repeat: good };
    },
    (lines) => printed.push(...lines),
  );
  return { asked, failed, printed: printed.join("\n") };
}

it("measures a late or never quiet page again after all the others, and the second result counts", async () => {
  const { asked, failed, printed } = await inTurn({
    "/late": [{ lcp: 4500 }, {}],
    "/busy": [{ quiet: false }, {}],
    "/fine": [{}],
  });
  expect(asked).toEqual(["/late", "/busy", "/fine", "/late", "/busy"]);
  expect(failed).toBe(0);
  expect(printed).toContain("wait /late  LCP 4500 ms");
});

it("fails a page that is late or never quiet the second time too", async () => {
  const { failed, printed } = await inTurn({
    "/late": [{ lcp: 4500 }, { lcp: 4100 }],
    "/busy": [{ quiet: false }, { quiet: false }],
  });
  expect(failed).toBe(2);
  expect(printed).toContain("LCP 4100 ms, limit 4000 (before: LCP 4500 ms)");
});

it("fails at once a page over a limit, with a wrong status, or that did not open", async () => {
  const { asked, failed } = await inTurn({
    "/heavy": [{ kb: 11 }],
    "/gone": [{ status: 500, quiet: false }],
    "/down": [new Error("refused")],
  });
  expect(asked).toHaveLength(3);
  expect(failed).toBe(3);
});

it("prints the layout shift of a visit and the server's own time", () => {
  const visit = { lcp: 1, blocking: 0, shift: 0.0123, kb: 1, requests: 1, html: 1, quiet: true };
  const result = { server: [85, 52], first: visit, repeat: visit };
  const lines = reportLines({ path: "/x" }, result, []);
  expect(lines[0]).toBe("ok   /x  html 1 KB gzipped, server 85/52 ms");
  expect(lines[1]).toContain("block 0 ms, shift 0.012, 1 KB");
});

it("reports a page with both visits, its HTML budget and each failure", () => {
  const visit = {
    lcp: 900,
    blocking: 120,
    kb: 250.1,
    requests: 18,
    prefetches: 4,
    html: 30.4,
    quiet: true,
  };
  const lines = reportLines({ path: "/x", budgetKb: 30 }, { first: visit, repeat: visit }, ["bad"]);
  expect(lines[0]).toBe("FAIL /x  html 30.4 KB gzipped (budget 30)");
  expect(lines[1]).toContain("first  LCP 900 ms, block 120 ms, 250.1 KB, 18 req (+4 prefetch)");
  expect(lines[2]).toContain("repeat");
  expect(lines.at(-1)).toContain("bad");
});

it("measures the whole list without names, and the named pages with their limits when listed", () => {
  expect(speedPages([])).toBe(PAGES);
  expect(speedPages(["/songs"])).toEqual([PAGES.find((page) => page.path === "/songs")]);
  expect(speedPages(["/nope"])).toEqual([{ path: "/nope", kb: null, requests: null }]);
});

it("lists each page once, with a numeric limit or none", () => {
  const paths = PAGES.map((page) => page.path);
  expect(new Set(paths).size).toBe(paths.length);
  for (const page of PAGES) {
    for (const limit of [page.kb, page.requests]) {
      expect(limit === null || limit > 0).toBe(true);
    }
  }
});

it("marks a visit that never got quiet", () => {
  const visit = { lcp: 1, blocking: 0, kb: 1, requests: 1, prefetches: 0, html: 1, quiet: false };
  expect(reportLines({ path: "/x" }, { first: visit, repeat: visit }, [])[1]).toContain(
    "NOT QUIET",
  );
});

it("tells the first byte, the first paint and the element of the largest paint", () => {
  const visit = {
    lcp: 900,
    blocking: 0,
    kb: 1,
    requests: 1,
    prefetches: 0,
    html: 1,
    quiet: true,
    byte: 120,
    paint: 480,
    lcpElement: "table.table",
  };
  expect(reportLines({ path: "/x" }, { first: visit, repeat: visit }, [])[1]).toContain(
    "[byte 120 ms, paint 480 ms, largest table.table]",
  );
});
