import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { type Browser, expect, test } from "@playwright/test";
import { CAP_KB, overWeight, recordText, weigh, weightLines } from "../scripts/page-weight.mjs";
import { SAMPLE, songPath } from "./sample";
import { frames, open } from "./sound";

// What a page weighs and how long the browser keeps its pictures (T76), and that its links ask for
// nothing ahead (T125). All need a production build: `next dev` serves every file fresh and in many
// pieces and never prefetches, so the file skips itself there.

const PICTURE_CACHE = "public, max-age=2592000, stale-while-revalidate=31536000";

/** The header of an address, fetched without the browser, so it shows what the server sends. */
async function cacheControl(baseURL: string | undefined, address: string) {
  const response = await fetch(new URL(address, baseURL), { redirect: "manual" });
  return { status: response.status, header: response.headers.get("cache-control") };
}

// 14 pictures say nothing of a weight and hide the table under a failure. For the whole file:
// Playwright refuses this one inside a `describe`.
test.use({ screenshot: "off" });

test.beforeAll(async ({ baseURL }) => {
  const home = await (await fetch(new URL("/", baseURL))).text();
  const chunk = /\/_next\/static\/chunks\/[^"']+\.js/.exec(home)?.[0];
  const { header } = await cacheControl(baseURL, chunk ?? "/");
  const production = header?.includes("immutable") === true;
  // In CI a skip would hide a lost check: there the build must be a production one.
  expect(production || !process.env.CI, "CI must run a production build").toBe(true);
  test.skip(!production, "not a production build (next dev)");
});

const PAGES: Record<string, () => Promise<string>> = {
  home: async () => "/",
  gamesSearch: async () => "/games",
  songs: async () => "/songs",
  tickets: async () => "/tickets",
  posters: async () => "/posters",
  library: async () => "/library",
  libraryItem: SAMPLE.libraryItem,
  seasons: async () => "/seasons",
  opponents: async () => "/opponents",
  venues: async () => "/venues",
  titles: async () => "/titles",
  cabinet: async () => "/basketball/titles",
  song: () => songPath(SAMPLE.fullSongId),
  season: async () => SAMPLE.newest,
  players: async () => "/players?tab=all",
  playersLeaders: async () => "/players?tab=leaders",
  game: SAMPLE.fullGame,
  opponent: SAMPLE.oneNameClub,
  venue: SAMPLE.busyVenue,
  competition: SAMPLE.busyCompetition,
  player: SAMPLE.striker,
  coach: SAMPLE.coach,
};

/** The scripts and styles a page loads, and the gzipped bytes of each, in a browser with nothing kept. */
async function filesOf(browser: Browser, address: string) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const reads: Promise<[string, number]>[] = [];
    page.on("response", (response) => {
      const kind = response.request().resourceType();
      if (kind === "script" || kind === "stylesheet") {
        const { pathname } = new URL(response.url());
        reads.push(response.body().then((body) => [pathname, gzipSync(body).length]));
      }
    });
    expect(await open(page, address), address).toBe(200); // an error page is light
    await page.waitForLoadState("load");
    return new Map(await Promise.all(reads));
  } finally {
    await context.close();
  }
}

const RECORD = path.join(import.meta.dirname, "..", "scripts", "page-record.json");

/** The KB of each page at the last commit: not the file on disk, which an earlier run of this task
 * may have written, so that two steps of 2 KB are one jump. */
function recordAtCommit(): Record<string, number> {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: path.dirname(RECORD), encoding: "utf8" });
  const name = "./page-record.json";
  return git("ls-tree", "HEAD", name) === "" ? {} : JSON.parse(git("show", `HEAD:${name}`));
}

// One test for all of them: what every page loads is known only when all are read.
test("the scripts and styles of a page stay under its cap, with no jump", async ({ browser }) => {
  expect(["everyPage", ...Object.keys(PAGES)].sort()).toEqual(Object.keys(CAP_KB).sort());
  const loaded: Record<string, Map<string, number>> = {};
  for (const [type, address] of Object.entries(PAGES)) {
    loaded[type] = await filesOf(browser, await address());
    expect(loaded[type].size, `${type}: no scripts or styles were read`).toBeGreaterThan(0);
  }
  const weights = weigh(loaded, recordAtCommit());
  console.log(weightLines(weights).join("\n"));
  expect(overWeight(weights)).toEqual([]);
  if (!process.env.CI) writeFileSync(RECORD, recordText(weights), "utf8");
});

test.describe("links ask for no page ahead", () => {
  for (const type of ["season", "game"]) {
    test(`a ${type} page scrolled to its end, and a press still moves inside it`, async ({
      page,
    }) => {
      const asked: string[] = []; // the requests of Next for a page, prefetches among them
      page.on("request", (request) => {
        const prefetch = request.headers()["next-router-prefetch"] !== undefined;
        if (prefetch || request.url().includes("_rsc=")) asked.push(request.url());
      });
      await open(page, (await PAGES[type]?.()) ?? "");
      // A screen at a time, so every link comes into view.
      const screens = await page.evaluate(() =>
        Math.ceil(document.documentElement.scrollHeight / window.innerHeight),
      );
      for (let screen = 1; screen <= screens; screen += 1) {
        await page.evaluate((to) => window.scrollTo(0, to * window.innerHeight), screen);
        await frames(page);
      }
      expect(asked).toEqual([]);
      await page.evaluate(() => Object.assign(window, { stayed: true }));
      const link = page.locator("main a[href^='/players/']").first();
      await link.click();
      await expect(page).toHaveURL(/\/players\/\d+$/);
      expect(await page.evaluate(() => (window as { stayed?: boolean }).stayed)).toBe(true);
      expect(asked.length).toBeGreaterThan(0);
      expect(asked.filter((url) => !new URL(url).pathname.startsWith("/players/"))).toEqual([]);
    });
  }
});

test.describe("the pictures of public/ are kept by the browser", () => {
  // The others come from the pictures' Worker, whose headers `pictures-worker.test.mjs` holds.
  test("/maccabipedia-logo.webp is kept 30 days", async ({ baseURL }) => {
    expect(await cacheControl(baseURL, "/maccabipedia-logo.webp")).toEqual({
      status: 200,
      header: PICTURE_CACHE,
    });
  });

  test("pages, answers and a missing picture are not kept as pictures", async ({ baseURL }) => {
    for (const address of [
      "/songs",
      await songPath(SAMPLE.fullSongId),
      "/api/sports",
      "/songs/banner/nothing-here.webp",
      "/songs/nothing-here.webp",
      "/titles/banner/nothing-here.webp",
      "/titles/nothing-here.webp",
      "/players/photos/nothing-here.webp",
      "/players/nothing-here.png",
      "/football/games/1.jpg",
      "/football/seasons/2021-22.png",
      "/nothing-here.png",
    ]) {
      const { header } = await cacheControl(baseURL, address);
      expect(header ?? "", address).not.toContain("2592000");
    }
    // each of these is a 404, and none keeps the picture header
    for (const address of [
      "/songs/banner/nothing-here.webp",
      "/songs/nothing-here.webp",
      "/titles/banner/nothing-here.webp",
      "/titles/nothing-here.webp",
      "/players/photos/nothing-here.webp",
      "/players/nothing-here.png",
      "/nothing-here.png",
    ]) {
      expect((await cacheControl(baseURL, address)).status, address).toBe(404);
    }
  });
});
