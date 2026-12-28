import { readdirSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { WEIGHT_KB } from "../scripts/page-limits.mjs";
import { gamePath, opponentPath, playerPath, songPath } from "./sample";
import { frames, open } from "./sound";

// What a page weighs and how long the browser keeps its pictures (T76), and that its links ask for
// nothing ahead (T125). All need a production build: `next dev` serves every file fresh and in many
// pieces and never prefetches, so the file skips itself there.

const PICTURE_CACHE = "public, max-age=2592000, stale-while-revalidate=31536000";
const kb = (bytes: number) => Math.round((bytes / 1024) * 10) / 10;

/** The header of an address, fetched without the browser, so it shows what the server sends. */
async function cacheControl(baseURL: string | undefined, address: string) {
  const response = await fetch(new URL(address, baseURL), { redirect: "manual" });
  return { status: response.status, header: response.headers.get("cache-control") };
}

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
  songs: async () => "/songs",
  titles: async () => "/titles",
  cabinet: async () => "/basketball/titles",
  song: () => songPath(900001),
  season: async () => "/football/seasons/2021-22",
  players: async () => "/players?tab=all",
  playersLeaders: async () => "/players?tab=leaders",
  game: () => gamePath("football", 8254),
  opponent: () => opponentPath("football", 8254),
  player: () => playerPath("football", 8254, "חלוץ"),
};

test.describe("scripts and styles of a page", () => {
  for (const [type, address] of Object.entries(PAGES)) {
    test(`${type} stays within its limit`, async ({ page }) => {
      const reads: Promise<number>[] = [];
      page.on("response", (response) => {
        const kind = response.request().resourceType();
        if (kind === "script" || kind === "stylesheet") {
          reads.push(response.body().then((body) => gzipSync(body).length));
        }
      });
      await open(page, await address());
      await page.waitForLoadState("load");
      const total = kb((await Promise.all(reads)).reduce((sum, size) => sum + size, 0));
      expect(total, `${type}: no scripts or styles were read`).toBeGreaterThan(0);
      expect(total, `${type}: ${total} KB of scripts and styles`).toBeLessThanOrEqual(
        WEIGHT_KB[type] ?? 0,
      );
    });
  }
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

test.describe("pictures are kept by the browser", () => {
  const still = readdirSync(path.join(import.meta.dirname, "..", "public", "songs", "stills"))[0];

  for (const address of [
    "/maccabipedia-logo.webp",
    "/songs/banner/tifo-2008-800.webp",
    "/titles/banner/football-800.webp",
    `/songs/stills/${still}`,
    "/players/photos/13458.webp",
    "/players/banner/football-2024-25-800.webp",
  ]) {
    test(`${address} is kept 30 days`, async ({ baseURL }) => {
      expect(await cacheControl(baseURL, address)).toEqual({ status: 200, header: PICTURE_CACHE });
    });
  }

  test("pages, answers and a missing picture are not kept as pictures", async ({ baseURL }) => {
    for (const address of [
      "/songs",
      await songPath(900001),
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
