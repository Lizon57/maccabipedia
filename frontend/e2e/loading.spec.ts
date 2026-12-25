import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";
import { paths } from "./sample";
import { axeViolations, open, ready, settled } from "./sound";

// The loaders and the failure cards of a move (T61). A slow answer is held by `page.route` until
// the test lets it go, and a lost connection is `context.setOffline`; the 250 ms of the delay are
// the page's own clock (`page.clock`), moved by the test, so nothing here waits for time to pass.
const SEASON = paths.season("football", "1976-77");
const LOADING = "טוענים את העמוד…";
const FILTERING = "מסננים את השירים…";
const WIDTHS = [390, 1280] as const;

/** The status of the page loader or of the list loader. */
const pageLoader = (page: Page) => page.getByRole("status").filter({ hasText: LOADING });
const listLoader = (page: Page) => page.getByRole("status").filter({ hasText: FILTERING });

/** A window of its own at a width: a phone below 768. Close the returned context when done. */
async function screenOf(browser: Browser, width: number, reducedMotion = false) {
  const phone = width < 768;
  const context = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });
  return { page: await context.newPage(), close: () => context.close() };
}

/** Holds the answers of moves (the `_rsc` requests, not the browser's prefetches) until `release`. */
async function hold(page: Page): Promise<() => void> {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/[?&]_rsc=/, async (route) => {
    if (route.request().headers()["next-router-prefetch"] !== undefined) {
      await route.continue();
      return;
    }
    await gate;
    await route.continue().catch(() => {});
  });
  return release;
}

/** The page's clock stops where it is and moves only by `page.clock.runFor`: the 250 ms of the delay
 * are then exact, and nothing waits for time to pass. */
async function freeze(page: Page): Promise<void> {
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
}

/** The unbuilt menu entries ("(בקרוב)") are disabled text, held to 3:1 by design (D71); a page
 * behind them that axe can read the colour of shows it. */
const UNBUILT_ENTRIES = ["<bdi>תארים</bdi>", "<bdi>מכבימדיה</bdi>"].map((htmlIncludes) => ({
  rule: "color-contrast",
  htmlIncludes,
}));

/** True while the page has no sideways scroll to either side. */
const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

const stillHere = (page: Page, address: string) =>
  expect(page).toHaveURL(new RegExp(`${address.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));

test.describe("the page loader", () => {
  for (const width of WIDTHS) {
    test(`covers the page below the header at ${width} while a move is slow, and goes at the end`, async ({
      browser,
    }) => {
      const { page, close } = await screenOf(browser, width);
      try {
        await open(page, "/songs");
        await freeze(page);
        const release = await hold(page);
        await page.locator("main a[href^='/songs/']").first().click();
        await page.clock.runFor(249);
        await expect(pageLoader(page)).toBeHidden();
        await page.clock.runFor(1);
        await expect(pageLoader(page)).toBeVisible();

        // It starts where what shows of the header ends (a scrolled header is cut), covers the width,
        // and the page under it is out of reach.
        const layer = pageLoader(page).locator("xpath=ancestor::div[contains(@class,'layer')][1]");
        const box = await layer.boundingBox();
        expect(box?.width).toBe(width);
        // the header may still be moving: wait for the edge to settle on it
        await expect
          .poll(async () => {
            const edge = (await layer.boundingBox())?.y ?? 0;
            return page.evaluate(
              (y) =>
                document.elementFromPoint(20, y - 1)?.closest("header") != null &&
                document.elementFromPoint(20, y + 1)?.closest("header") == null,
              edge,
            );
          })
          .toBe(true);
        await expect(page.locator("#main-content")).toHaveAttribute("inert", "");
        expect(await noSidewaysScroll(page)).toBe(true);

        release();
        await expect(page).toHaveURL(/\/songs\/\d+$/);
        await expect(pageLoader(page)).toBeHidden();
        await expect(page.locator("#main-content")).not.toHaveAttribute("inert", "");
      } finally {
        await close();
      }
    });

    test(`is sound for a reader with reduced motion at ${width}: axe, and the logo whole and still`, async ({
      browser,
    }) => {
      const { page, close } = await screenOf(browser, width, true);
      try {
        await open(page, "/songs");

        const release = await hold(page);
        await page.locator("main a[href^='/songs/']").first().click();
        await expect(pageLoader(page)).toBeVisible();
        expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
        // The animated logo has no animation to clip it: the full-colour one stands in front.
        const fill = pageLoader(page).locator("svg").last();
        await expect(fill).toHaveCSS("clip-path", "none");
        release();
        await expect(pageLoader(page)).toBeHidden();
      } finally {
        await close();
      }
    });
  }

  // Every kind of move, not only the songs: a link of the menu, one of a page, Back.
  const MOVES: { name: string; from: string; link: (page: Page) => Locator; to: RegExp }[] = [
    {
      name: "the header's link to the home page",
      from: "/songs",
      link: (page) =>
        page
          .locator("header")
          .getByRole("link", { name: /לעמוד הראשי/ })
          .first(),
      to: /\/$/,
    },
    {
      name: "a season to a player",
      from: SEASON,
      link: (page) => page.locator("main a[href^='/players/']").first(),
      to: /\/players\/\d+$/,
    },
    {
      name: "a season to a game",
      from: SEASON,
      link: (page) => page.locator("main a[href^='/football/games/']").first(),
      to: /\/football\/games\/\d+$/,
    },
  ];
  for (const move of MOVES) {
    test(`shows for ${move.name}, when it is slow`, async ({ page }) => {
      await open(page, move.from);
      await freeze(page);
      const release = await hold(page);
      const link = move.link(page);
      await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
      await link.click();
      await page.clock.runFor(250);
      await expect(pageLoader(page)).toBeVisible();
      release();
      await expect(page).toHaveURL(move.to);
      await expect(pageLoader(page)).toBeHidden();
    });
  }

  test("a player's page to a season of his", async ({ page }) => {
    await open(page, SEASON);
    await page.locator("main a[href^='/players/']").first().click();
    await expect(page).toHaveURL(/\/players\/\d+$/);
    await ready(page);
    await freeze(page);
    const release = await hold(page);
    await page.locator("main a[href^='/football/seasons/']").first().click();
    await page.clock.runFor(250);
    await expect(pageLoader(page)).toBeVisible();
    release();
    await expect(page).toHaveURL(/\/football\/seasons\/[\d-]+$/);
    await expect(pageLoader(page)).toBeHidden();
  });

  test("shows nothing when the page answers inside 250 ms", async ({ page }) => {
    await open(page, "/songs");
    await freeze(page);
    await page.locator("main a[href^='/songs/']").first().click();
    await expect(page).toHaveURL(/\/songs\/\d+$/);
    await page.clock.runFor(1000);
    await expect(pageLoader(page)).toBeHidden();
  });

  test("starts nothing for a Ctrl+click, or a link to a place in the page", async ({
    page,
    context,
  }) => {
    await open(page, "/songs");
    await freeze(page);
    const release = await hold(page);
    const opened = context.waitForEvent("page");
    await page
      .locator("main a[href^='/songs/']")
      .first()
      .click({ modifiers: ["Control"] });
    await (await opened).close();
    await page.locator("a.skip-link").focus();
    await page.keyboard.press("Enter");
    await page.clock.runFor(1000);
    await expect(pageLoader(page)).toBeHidden();
    await expect(listLoader(page)).toBeHidden();
    release();
  });

  test("Back after a slow move returns to the same place, with no loader left", async ({
    page,
  }) => {
    await open(page, SEASON);
    const link = page.locator("main a[href^='/football/games/']").first();
    await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await settled(page);
    const before = await page.evaluate(() => Math.round(window.scrollY));
    expect(before).toBeGreaterThan(300);
    await freeze(page);
    const release = await hold(page);
    await link.click();
    await page.clock.runFor(250);
    await expect(pageLoader(page)).toBeVisible();
    // The old page was covered, not removed: it keeps its length, so the place is kept.
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(before);
    release();
    await expect(page).toHaveURL(/\/football\/games\/\d+$/);
    await page.clock.resume();
    await page.goBack();
    await stillHere(page, SEASON);
    await settled(page);
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(before);
    await expect(pageLoader(page)).toBeHidden();
  });
});

test.describe("the list loader", () => {
  const FILTERED = "/songs?kind=stands";
  const box = (page: Page) => page.getByRole("search", { name: "חיפוש וסינון" });

  for (const width of WIDTHS) {
    test(`covers the results while a filter is slow at ${width}, with the box usable`, async ({
      browser,
    }) => {
      const { page, close } = await screenOf(browser, width);
      try {
        await open(page, FILTERED);
        await freeze(page);
        const release = await hold(page);
        await box(page).getByRole("link", { name: /^שחקן/ }).click();
        await page.clock.runFor(249);
        await expect(listLoader(page)).toBeHidden();
        await page.clock.runFor(1);
        await expect(listLoader(page)).toBeVisible();
        // A list wait is not the page's.
        await expect(pageLoader(page)).toBeHidden();
        await expect(page.locator("#main-content")).not.toHaveAttribute("inert", "");
        expect(await noSidewaysScroll(page)).toBe(true);
        // The results are hidden but keep their room; the box answers while they wait.
        await expect(page.locator("#results ul a").first()).toBeHidden();
        await box(page).getByRole("searchbox").fill("רשימה");
        await expect(box(page).getByRole("searchbox")).toHaveValue("רשימה");
        release();
        await expect(page.locator("#results-title")).toHaveText("4 שירים");
        await expect(listLoader(page)).toBeHidden();
        await expect(page.locator("#results ul a").first()).toBeVisible();
      } finally {
        await close();
      }
    });

    test(`is sound for a reader with reduced motion at ${width}: axe`, async ({ browser }) => {
      const { page, close } = await screenOf(browser, width, true);
      try {
        await open(page, FILTERED);

        const release = await hold(page);
        await box(page).getByRole("link", { name: /^שחקן/ }).click();
        await expect(listLoader(page)).toBeVisible();
        expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
        release();
        await expect(listLoader(page)).toBeHidden();
      } finally {
        await close();
      }
    });
  }

  test("shows nothing when the list answers inside 250 ms", async ({ page }) => {
    await open(page, FILTERED);
    await freeze(page);
    await box(page).getByRole("link", { name: /^שחקן/ }).click();
    await expect(page.locator("#results-title")).toHaveText("4 שירים");
    await page.clock.runFor(1000);
    await expect(listLoader(page)).toBeHidden();
  });

  test("'עוד שירים' keeps its cards and shows no loader", async ({ page }) => {
    await open(page, "/songs?sport=football");
    await freeze(page);
    const release = await hold(page);
    const cards = page.locator("#results ul a");
    const shown = await cards.count();
    await page.getByRole("link", { name: /^עוד שירים/ }).click();
    await page.clock.runFor(1000);
    await expect(listLoader(page)).toBeHidden();
    await expect(cards.first()).toBeVisible();
    release();
    await expect(cards).not.toHaveCount(shown);
  });

  test("a move from the list to another page is the page loader's", async ({ page }) => {
    await open(page, FILTERED);
    await freeze(page);
    const release = await hold(page);
    await page.locator("#results ul a").first().click();
    await page.clock.runFor(250);
    await expect(pageLoader(page)).toBeVisible();
    await expect(listLoader(page)).toBeHidden();
    release();
    await expect(page).toHaveURL(/\/songs\/\d+$/);
  });

  test("a page with no list shows nothing for a move of its query alone", async ({ page }) => {
    await open(page, SEASON);
    await freeze(page);
    const release = await hold(page);
    await page.evaluate(() =>
      (window as unknown as { next: { router: { push(url: string): void } } }).next.router.push(
        `${location.pathname}?x=1`,
      ),
    );
    await page.clock.runFor(1000);
    await expect(pageLoader(page)).toBeHidden();
    await expect(listLoader(page)).toBeHidden();
    release();
  });
});

test.describe("the failure cards, with the connection lost", () => {
  for (const width of WIDTHS) {
    test(`the page's card at ${width}: shown, tries again, and the move lands when the connection is back`, async ({
      browser,
    }) => {
      const { page, close } = await screenOf(browser, width);
      try {
        await open(page, "/songs");
        await page.context().setOffline(true);
        await page.locator("main a[href^='/songs/']").first().click();
        const card = page.getByRole("heading", { level: 1, name: "העמוד לא נטען" });
        await expect(card).toBeVisible();
        expect(await noSidewaysScroll(page)).toBe(true);
        await stillHere(page, "/songs");

        // "נסו שוב" shows the loader for a second, then the card again while still offline.
        await page.getByRole("button", { name: "נסו שוב" }).click();
        await expect(pageLoader(page)).toBeVisible();
        await expect(card).toBeVisible();

        await page.context().setOffline(false);
        await expect(page).toHaveURL(/\/songs\/\d+$/);
        await expect(card).toBeHidden();
        await expect(page.locator("#main-content")).not.toHaveAttribute("inert", "");
      } finally {
        await close();
      }
    });

    test(`the list's card at ${width}: the filter is kept, and the list comes when the connection is back`, async ({
      browser,
    }) => {
      const { page, close } = await screenOf(browser, width);
      try {
        await open(page, "/songs?kind=stands");
        await page.context().setOffline(true);
        await page
          .getByRole("search", { name: "חיפוש וסינון" })
          .getByRole("link", { name: /^שחקן/ })
          .click();
        const card = page.getByRole("heading", { level: 2, name: "השירים לא נטענו" });
        await expect(card).toBeVisible();
        await expect(page.getByText("הסינון שבחרתם נשמר. אפשר לנסות שוב.")).toBeVisible();
        // Only the list is replaced: the box is there and the page is not covered.
        await expect(
          page.getByRole("search", { name: "חיפוש וסינון" }).getByRole("searchbox"),
        ).toBeEnabled();
        await expect(pageLoader(page)).toBeHidden();
        expect(await noSidewaysScroll(page)).toBe(true);

        await page.context().setOffline(false);
        await expect(page.locator("#results-title")).toHaveText("4 שירים");
        await expect(card).toBeHidden();
      } finally {
        await close();
      }
    });
  }

  test("the cards are sound with reduced motion: axe", async ({ browser }) => {
    const { page, close } = await screenOf(browser, 390, true);
    try {
      await open(page, "/songs?kind=stands");
      await page.context().setOffline(true);
      await page
        .getByRole("search", { name: "חיפוש וסינון" })
        .getByRole("link", { name: /^שחקן/ })
        .click();
      await expect(page.getByRole("heading", { name: "השירים לא נטענו" })).toBeVisible();
      expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
      await page.getByRole("button", { name: "נסו שוב" }).click();
      await page.context().setOffline(false);
      await expect(page.locator("#results-title")).toHaveText("4 שירים");
    } finally {
      await close();
    }
  });
});

const pushFrom = (page: Page, url: string) =>
  page.evaluate(
    (address) =>
      (window as unknown as { next: { router: { push(url: string): void } } }).next.router.push(
        address,
      ),
    url,
  );

test.describe("fixes of the review", () => {
  const retryButton = (page: Page) => page.getByRole("button", { name: "נסו שוב" });

  test("the page card can be reached on a phone held sideways", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
    });
    try {
      const page = await context.newPage();
      await open(page, "/songs");
      await context.setOffline(true);
      await page.locator("main a[href^='/songs/']").first().click();
      await expect(retryButton(page)).toBeAttached();
      // the wheel over the card moves the card, not the page behind it
      await page.mouse.move(400, 250);
      await expect
        .poll(async () => {
          await page.mouse.wheel(0, 300);
          const box = await retryButton(page).boundingBox();
          return (box?.y ?? 9999) + (box?.height ?? 0) <= 390;
        })
        .toBe(true);
      await retryButton(page).click();
      await expect(pageLoader(page)).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test("'עוד שירים' with the connection lost keeps its cards and shows the list's card under them", async ({
    page,
  }) => {
    await open(page, "/songs?sport=football");
    const cards = page.locator("#results ul a");
    const shown = await cards.count();
    await page.context().setOffline(true);
    await page.getByRole("link", { name: /^עוד שירים/ }).click();
    const card = page.getByRole("alert").filter({ hasText: "השירים לא נטענו" });
    await expect(card).toBeVisible();
    await expect(card).toContainText("הסינון שבחרתם נשמר. אפשר לנסות שוב.");
    await expect(cards).toHaveCount(shown);
    await expect(cards.first()).toBeVisible();
    await expect(listLoader(page)).toBeHidden();
    await page.context().setOffline(false);
    await expect(cards).not.toHaveCount(shown);
    await expect(card).toBeHidden();
  });

  test("'try again' keeps the # of the address, for a list and for a page", async ({ page }) => {
    await open(page, "/songs?kind=stands");
    await page.context().setOffline(true);
    await pushFrom(page, "/songs?kind=player#results");
    await retryButton(page).click();
    await page.context().setOffline(false);
    await expect(page).toHaveURL(/\/songs\?kind=player#results$/);

    await open(page, "/songs");
    const href = await page.locator("main a[href^='/songs/']").first().getAttribute("href");
    await page.context().setOffline(true);
    await pushFrom(page, `${href}#top`);
    await expect(retryButton(page)).toBeVisible();
    await retryButton(page).click();
    await page.context().setOffline(false);
    await expect(page).toHaveURL(new RegExp(`${href}#top$`));
  });

  test("a move that ends on the page on screen leaves nothing covered", async ({ page }) => {
    await open(page, "/songs?kind=stands");
    await freeze(page);
    const release = await hold(page);
    // another spelling of the same address
    await pushFrom(page, "/songs/?kind=stands");
    await page.clock.runFor(1000);
    await expect(pageLoader(page)).toBeHidden();
    await expect(page.locator("#main-content")).not.toHaveAttribute("inert", "");
    release();
  });

  test("a move redirected back to the page on screen ends", async ({ page }) => {
    await open(page, "/songs?kind=stands");
    await freeze(page);
    await page.route(/\/songs\/redirect\?.*_rsc=/, async (route) => {
      await route.fulfill({ status: 307, headers: { location: "/songs?kind=stands&_rsc=x" } });
    });
    await pushFrom(page, "/songs/redirect");
    await page.clock.runFor(5000);
    await expect(pageLoader(page)).toBeHidden();
    await expect(page.locator("#main-content")).not.toHaveAttribute("inert", "");
  });

  test("a slow move keeps its loader for as long as it is slow", async ({ page }) => {
    await open(page, "/songs");
    await freeze(page);
    const release = await hold(page);
    await page.locator("main a[href^='/songs/']").first().click();
    await page.clock.runFor(250);
    await expect(pageLoader(page)).toBeVisible();
    await page.clock.runFor(60_000);
    await expect(pageLoader(page)).toBeVisible();
    release();
    await expect(pageLoader(page)).toBeHidden();
  });

  test("after 'נסו שוב' by keyboard the focus is kept, and the cards are alerts", async ({
    page,
  }) => {
    await open(page, "/songs?kind=stands");
    await page.context().setOffline(true);
    await page
      .getByRole("search", { name: "חיפוש וסינון" })
      .getByRole("link", { name: /^שחקן/ })
      .click();
    const list = page.getByRole("alert").filter({ hasText: "השירים לא נטענו" });
    await expect(list).toBeVisible();
    await retryButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(listLoader(page)).toBeVisible();
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
    await page.context().setOffline(false);
    await expect(list).toBeHidden();

    await open(page, "/songs");
    await page.context().setOffline(true);
    await page.locator("main a[href^='/songs/']").first().click();
    const whole = page.getByRole("alert").filter({ hasText: "העמוד לא נטען" });
    await expect(whole).toBeVisible();
    await retryButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(pageLoader(page)).toBeVisible();
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
    await page.context().setOffline(false);
    await expect(page).toHaveURL(/\/songs\/\d+$/);
  });
});
