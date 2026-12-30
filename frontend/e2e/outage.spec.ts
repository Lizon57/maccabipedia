import { type ChildProcess, spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { BUILD_FOLDER_ENV, buildFolder } from "../../scripts/build-folder.mjs";
import { isProductionSite } from "../../scripts/health.mjs";
import { stopTree } from "../../scripts/process-tree.mjs";
import { FRESH_MS, HUNG_MS } from "../src/lib/api/site-state";
import { type Mode, NEW_LABEL, StandIn } from "./outage-api";
import { gameDetail, paths, SAMPLE } from "./sample";
import { ready } from "./sound";

// What the site does when its API is stopped, hung, on another contract or has new data (T18, D108).
// It needs a production build (`next start` keeps answers; `next dev` keeps nothing), so it runs a
// second web server of the same build in front of a stand-in for the API, and never touches the
// servers the dev loop started.
const FRONTEND = path.join(import.meta.dirname, "..");
const WEB = (process.env.WEB_URL ?? "http://localhost:3100").replace(/\/$/, "");
const FOLDER = buildFolder(new URL(WEB).port);
const BUILD = path.join(FRONTEND, FOLDER);
const UNAVAILABLE = "העמוד לא נטען";
const NOT_FOUND = "העמוד לא נמצא";
// The memories of the gate are in time, so a test waits them out: that is the rule, not a delay.
const MEMORY_MS = FRESH_MS + 200;
const HUNG_MEMORY_MS = HUNG_MS + 200;

test.describe.configure({ mode: "serial" });

/** The site is asked, not its folder: beside `next dev` an old build may lie there (T107). */
async function skipUnlessBuilt() {
  const built = await isProductionSite(WEB);
  // In CI a skip would hide a lost check: there the site must be a production one.
  expect(built !== false || !process.env.CI, "CI must run a production build").toBe(true);
  test.skip(built === false, "the site is `next dev`, which keeps no answers");
}

async function freePort(): Promise<number> {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as net.AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** A second web server of the build, whose API is `standIn`; resolves once it answers anything. */
async function startWeb(standIn: StandIn): Promise<{ web: string; server: ChildProcess }> {
  const port = await freePort();
  const web = `http://127.0.0.1:${port}`;
  const next = path.join(FRONTEND, "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [next, "start", "--port", String(port)], {
    cwd: FRONTEND,
    env: { ...process.env, API_INTERNAL_URL: standIn.url, [BUILD_FOLDER_ENV]: FOLDER },
    stdio: "ignore",
    windowsHide: true,
    // Its own process group off Windows, so `stopTree` can kill the group (as `startService` does).
    detached: process.platform !== "win32",
  });
  try {
    await expect
      .poll(
        () =>
          fetch(`${web}/`).then(
            (r) => r.status,
            () => 0,
          ),
        { timeout: 30_000 },
      )
      .not.toBe(0);
  } catch (error) {
    if (server.pid !== undefined) await stopTree(server.pid); // never leave it running
    throw error;
  }
  return { web, server };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test.describe("the API stopped, hung, on another contract, or with new data", () => {
  let standIn: StandIn;
  let web = "";
  let server: ChildProcess | null = null;
  let seen: { season: string; game: string; label: string; opponent: string };
  let unseenSeason = "";
  let firstView = new Map<string, number>();

  /** One plain request, as a reader with scripts off. */
  async function get(address: string): Promise<{ status: number; html: string; headers: Headers }> {
    const response = await fetch(`${web}${address}`);
    return { status: response.status, html: await response.text(), headers: response.headers };
  }

  async function expectPage(address: string, text: string) {
    const { status, html } = await get(address);
    expect(status, address).toBe(200);
    expect(html, address).toContain(text);
    expect(html, address).not.toContain(UNAVAILABLE);
  }

  async function expect503(address: string) {
    const { status, html, headers } = await get(address);
    expect(status, address).toBe(503);
    expect(headers.get("x-content-type-options"), address).toBe("nosniff");
    expect(html, address).toContain(UNAVAILABLE);
  }

  async function setMode(mode: Mode, waitMs = MEMORY_MS) {
    await standIn.setMode(mode);
    await sleep(waitMs);
  }

  test.beforeAll(async () => {
    await skipUnlessBuilt();
    // Pages are found in the main servers' sample (D111): a game by its wiki page.
    const game = await gameDetail("football", 8254);
    seen = {
      season: paths.season("football", game.season.slug),
      game: paths.game("football", game.id),
      label: game.season.label,
      opponent: game.opponent.name,
    };
    unseenSeason = SAMPLE.newest;
    expect(unseenSeason).not.toBe(seen.season);
    standIn = new StandIn(WEB);
    await standIn.listen();
    const started = await startWeb(standIn);
    web = started.web;
    server = started.server;
    firstView = new Map(standIn.calls);
  });

  test.afterAll(async () => {
    if (server?.pid !== undefined) await stopTree(server.pid);
    await standIn?.close();
  });

  test("no page is baked by the build", () => {
    const baked = readdirSync(path.join(BUILD, "server", "app")).filter((f) => f.endsWith(".html"));
    expect(baked).toEqual(["_global-error.html"]);
  });

  test("the home page asks for one small answer, a season page makes one call of its own, a second view only asks health", async () => {
    // The first view of the whole site (the home page): health, the list of pages and the newest
    // seasons, for the 404 page, which Next draws beside every page.
    expect([...firstView.keys()].sort()).toEqual(["/api/health", "/api/menu", "/api/pages"]);
    standIn.resetCalls();
    await expectPage(unseenSeason, "2021/22");
    expect(standIn.otherCalls).toEqual(["/api/sports/football/seasons/2021-22"]);
    expect(standIn.calls.get("/api/sports/football/seasons/2021-22")).toBe(1);
    await sleep(MEMORY_MS);
    standIn.resetCalls();
    await expectPage(unseenSeason, "2021/22");
    expect([...standIn.calls.keys()]).toEqual(["/api/health"]);
  });

  test("the pages of the sample are seen, and an address that is no page is a 404 with the site around it", async () => {
    await expectPage("/", "מכביפדיה");
    await expectPage(seen.season, seen.label);
    await expectPage(seen.game, seen.opponent);
    await expectPage("/songs", "אוסף השירים");
    for (const address of [
      "/football/games/abc",
      "/cricket/games/1",
      "/football/games/999999999",
      "/nope",
    ]) {
      const { status, html } = await get(address);
      expect(status, address).toBe(404);
      expect(html, address).toContain(NOT_FOUND);
      expect(html, address).toContain("תפריט ראשי");
    }
  });

  test("with the API stopped, a page seen before is 200, also by a click, and one not seen is the 503", async ({
    browser,
  }) => {
    await setMode("stopped");
    await expectPage("/", "מכביפדיה");
    await expectPage(seen.season, seen.label);
    await expectPage(seen.game, seen.opponent);
    // The songs are one kept answer: a filtered list works with the API stopped (T50).
    await expectPage("/songs", "אוסף השירים");
    await expectPage("/songs?kind=player", "4 שירים");
    await expectPage(`/songs?q=${encodeURIComponent("רשימה א")}`, "שיר אחד");
    await expect503(SAMPLE.older);
    // An address with no route has the full 404, not a 503.
    const nope = await get("/nope");
    expect(nope.status).toBe(404);
    expect(nope.html).toContain(NOT_FOUND);
    expect(nope.html).toContain("תפריט ראשי");
    // An address that is no page stays a 404, not a 503.
    expect((await get("/football/games/abc")).status).toBe(404);
    expect((await get("/football/games/999999999")).status).toBe(404);

    const context = await browser.newContext({ javaScriptEnabled: true });
    try {
      const page = await context.newPage();
      await page.goto(`${web}${seen.season}`);
      await ready(page);
      await page.evaluate(() => {
        (window as unknown as { sameDocument: boolean }).sameDocument = true;
      });
      await page.locator(`a[href="${seen.game}"]`).first().click();
      await expect(page).toHaveURL(`${web}${seen.game}`);
      await expect(page.locator("main")).toContainText(seen.opponent);
      await expect(page.locator("main")).not.toContainText(UNAVAILABLE);
      // The click was a navigation inside the page, not a new document.
      expect(
        await page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument),
      ).toBe(true);
    } finally {
      await context.close();
    }
  });

  test("with the API hung, the pages seen answer, one check is made per 5 s, and the API is not asked for a page", async () => {
    // Counted from the moment it hangs: a late request of the test before may make the one check
    // during the wait, and it is then believed for 5 s (T124).
    standIn.resetCalls();
    await setMode("hung");
    const [season, game, unseen] = await Promise.all([
      get(seen.season),
      get(seen.game),
      get(SAMPLE.older),
    ]);
    expect([season.status, game.status, unseen.status]).toEqual([200, 200, 503]);
    expect(season.html).toContain(seen.label);
    expect(unseen.html).toContain(UNAVAILABLE);
    // A view after the memory of a good check would have run out: a hung API is not asked again.
    await sleep(MEMORY_MS);
    expect((await get(seen.season)).status).toBe(200);
    expect([...standIn.calls.entries()]).toEqual([["/api/health", 1]]);
  });

  test("with the API on another contract, the same", async () => {
    await setMode("contract", HUNG_MEMORY_MS);
    standIn.resetCalls();
    await expectPage(seen.season, seen.label);
    await expectPage(seen.game, seen.opponent);
    await expect503(SAMPLE.older);
    expect(standIn.otherCalls).toEqual([]);
  });

  test("when the API comes back with new data, the next view shows it, and not before", async () => {
    await setMode("stopped");
    await expectPage(seen.season, seen.label);
    await setMode("newdata");
    await expectPage(seen.season, NEW_LABEL);
    await expectPage(seen.season, NEW_LABEL);
  });

  test("when the hung API answers again with new data, the view after the wait shows it", async () => {
    await setMode("hung", MEMORY_MS);
    await expectPage(seen.season, NEW_LABEL);
    await setMode("up", HUNG_MEMORY_MS);
    // Same data as before the outage: what is kept is of another version, so the page is asked again.
    await expectPage(seen.season, seen.label);
  });

  test("with the API up and one page failing, a click shows the card of the site and a full load is a 500", async ({
    browser,
  }) => {
    await setMode("up", MEMORY_MS);
    const unseen = SAMPLE.older;
    const context = await browser.newContext();
    try {
      // The way to an older season is the season page's own link to
      // its neighbour.
      const page = await context.newPage();
      await page.goto(`${web}${seen.season}`);
      await ready(page);
      await standIn.setMode("failing");
      await page
        .getByRole("navigation", { name: "עונות סמוכות" })
        .first()
        .locator(`a[href="${unseen}"]`)
        .click();
      await expect(page.getByRole("heading", { level: 1, name: UNAVAILABLE })).toBeVisible();
      await expect(page.getByRole("link", { name: "נסו שוב" })).toBeVisible();
      await expect(page.getByRole("link", { name: "לעמוד הראשי", exact: true })).toBeVisible();
    } finally {
      await context.close();
    }
    expect((await get(unseen)).status).toBe(500);
  });

  test("a portal whose answer failed says which list it is, in place of the site's card", async ({
    page,
  }) => {
    await setMode("failing");
    for (const [address, title] of [
      ["/players", "השחקנים לא נטענו"],
      ["/opponents", "היריבות לא נטענו"],
      ["/games", "חיפוש המשחקים לא נטען"],
    ] as const) {
      await page.goto(`${web}${address}`);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(page).toHaveTitle(`${title} | מכביפדיה`);
      await expect(page.getByRole("link", { name: "נסו שוב" })).toBeVisible();
    }
  });
});

test.describe("a web server that starts while the API is down", () => {
  let standIn: StandIn;
  let web = "";
  let server: ChildProcess | null = null;

  test.beforeAll(async () => {
    await skipUnlessBuilt();
    standIn = new StandIn(WEB);
    await standIn.listen();
    await standIn.setMode("stopped");
    ({ web, server } = await startWeb(standIn));
  });

  test.afterAll(async () => {
    if (server?.pid !== undefined) await stopTree(server.pid);
    await standIn?.close();
  });

  test("has kept nothing, so a page is the 503, and a malformed address is the full 404", async () => {
    // The home page needs no answer: the menu has none (T09), and a 404 page does without.
    expect((await fetch(`${web}/`)).status).toBe(200);
    // A ball of the progress board has no page to give, so it leads back to the board (T158).
    for (const address of ["/random/game/football", "/random/player/football"]) {
      const response = await fetch(`${web}${address}`, { redirect: "manual" });
      expect(response.status, address).toBe(307);
      expect(response.headers.get("location"), address).toMatch(/\/$/);
    }
    for (const address of ["/seasons", SAMPLE.double, "/nope"]) {
      const response = await fetch(`${web}${address}`);
      const html = await response.text();
      expect(response.status, address).toBe(503);
      expect(html, address).toContain(UNAVAILABLE);
    }
    const response = await fetch(`${web}/football/games/abc`);
    const html = await response.text();
    expect(response.status).toBe(404);
    expect(html).toContain(NOT_FOUND);
    expect(html).toContain("תפריט ראשי");
  });

  test("answers as soon as the API is up", async () => {
    await standIn.setMode("up");
    await expect.poll(() => fetch(`${web}/`).then((r) => r.status), { timeout: 10_000 }).toBe(200);
  });
});
