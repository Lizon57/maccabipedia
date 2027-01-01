import { expect, test } from "@playwright/test";
import { restingPoint, stickBar } from "./contents";
import { SAMPLE } from "./sample";
import {
  axeViolations,
  DESKTOP,
  expectSound,
  open,
  screenOptions,
  settled,
  sideways,
  UNBUILT_ENTRIES,
  wheel,
} from "./sound";

const HEADER = "header";

test.describe("the frame of every page", () => {
  test("home has the shell @smoke", async ({ page }) => {
    await expectSound(page, "/");
    await expect(page.getByRole("link", { name: "דילוג לתוכן" })).toBeAttached();
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("link", { name: "מכביפדיה, לעמוד הראשי" }).first()).toBeAttached();
    await expect(page.getByRole("navigation", { name: "תפריט ראשי" })).toBeAttached();
    await expect(page.locator('img[src="/maccabi-symbol.svg"]')).toBeAttached();
    await expect(page.locator("#main-content")).toBeAttached();
  });

  test("the tab has the Maccabi symbol, as a drawing and for older browsers @smoke", async ({
    page,
    request,
  }) => {
    await open(page, "/");
    const icons = page.locator('link[rel="icon"]');
    const links = await icons.evaluateAll((all) => all.map((icon) => icon.getAttribute("href")));
    expect(links.map((link) => link?.split("?")[0]).sort()).toEqual(["/favicon.ico", "/icon.svg"]);
    for (const link of links) {
      const response = await request.get(link ?? "");
      expect(response.status(), link ?? "").toBe(200);
      expect(response.headers()["content-type"], link ?? "").toMatch(/^image\//);
    }
  });

  test("a shared link has the page's title and line, and the site's picture", async ({
    page,
    request,
  }) => {
    const content = (name: string) =>
      page.locator(`meta[property="${name}"], meta[name="${name}"]`).getAttribute("content");
    // A page with a line of its own, and one with the site's.
    for (const [address, line] of [
      ["/players", /^שחקני מכבי תל אביב/],
      ["/", /^ההיסטוריה של מכבי תל אביב/],
    ] as const) {
      await open(page, address);
      expect(await content("og:title")).toBe(await page.title());
      expect(await content("og:description")).toMatch(line);
      expect(await content("twitter:card")).toBe("summary_large_image");
      const picture = new URL((await content("og:image")) ?? "");
      // The dev loop's `SITE_URL`; without it Next writes `localhost`.
      expect(picture.hostname).toBe("127.0.0.1");
      const response = await request.get(picture.pathname);
      expect(response.headers()["content-type"]).toBe("image/jpeg");
    }
  });

  test("a phone's home screen gets our icon and name, and the site opens in the browser", async ({
    page,
    request,
  }) => {
    await open(page, "/players");
    const icon = page.locator('link[rel="apple-touch-icon"]');
    await expect(icon).toHaveAttribute("sizes", "180x180");
    const response = await request.get((await icon.getAttribute("href")) ?? "");
    expect(response.headers()["content-type"]).toBe("image/png");
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute(
      "content",
      "מכביפדיה",
    );
    await expect(page.locator('meta[name$="web-app-capable"]')).toHaveCount(0);
  });

  test("an unknown address is a 404 with the same shell @smoke", async ({ page }) => {
    expect(await open(page, "/nope")).toBe(404);
    await expect(page.getByRole("heading", { name: "העמוד לא נמצא" })).toBeVisible();
    expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
    await expect(page.getByRole("navigation", { name: "תפריט ראשי" })).toBeAttached();
    await expect(page.locator('img[src="/maccabi-symbol.svg"]')).toBeAttached();
    await expect(page.locator('a[href="#"]')).toHaveCount(0);
    await expect(page.locator("#main-content")).toBeAttached();
  });

  test("the menu opens the seasons portal from the name and a branch of it from a ball @smoke", async ({
    page,
  }) => {
    await open(page, "/");
    const nav = page.getByRole("navigation", { name: "תפריט ראשי" });
    for (const [address, branch] of [
      ["/seasons", "כדורגל"],
      ["/seasons?sport=basketball", "כדורסל"],
      ["/seasons?sport=volleyball", "כדורעף"],
    ] as const) {
      // The balls only: the name "עונות" has football's address too.
      const ball = nav.locator(`a[aria-label][href="${address}"]`);
      await expect(ball).toHaveCount(1);
      await expect(ball).toHaveAttribute("aria-label", `עונות, ${branch}`);
      await expect(ball).toHaveAttribute("title", `עונות, ${branch}`);
    }
    await expect(nav.locator("a:not([aria-label])", { hasText: /^עונות$/ })).toHaveAttribute(
      "href",
      "/seasons",
    );
    await expect(page.locator('a[href="#"]')).toHaveCount(0);
  });

  test("a game of another sport, a bad ID and an unknown ID or season are 404", async ({
    page,
  }) => {
    const football = await SAMPLE.fullGame();
    const id = football.split("/").pop();
    for (const path of [
      `/basketball/games/${id}`,
      "/football/games/abc",
      "/football/games/999999999",
      "/football/seasons/1975-76",
      "/football/seasons/abc",
      "/basketball/seasons/1993-94",
    ]) {
      expect(await open(page, path), path).toBe(404);
    }
  });
});

test("a page, a 404 and a file carry the four security headers, and no sign of the servers @smoke", async ({
  request,
}) => {
  // The API sends its own `nosniff`; Next adds none of the others to a proxied answer.
  const api = (await request.get("/api/health")).headers();
  expect(api["x-content-type-options"]).toBe("nosniff");
  for (const name of [
    "referrer-policy",
    "x-frame-options",
    "permissions-policy",
    "x-powered-by",
    "server",
  ]) {
    expect(api[name], name).toBeUndefined();
  }
  for (const path of ["/", "/nope", "/maccabi-symbol.svg"]) {
    const response = await request.get(path);
    const headers = response.headers();
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["permissions-policy"], path).toBe("camera=(), microphone=(), geolocation=()");
    expect(headers["x-powered-by"], path).toBeUndefined();
    expect(headers.server, path).toBeUndefined();
  }
});

test.describe("the header on a laptop", () => {
  test.use({ viewport: DESKTOP });

  test("goes slim by scrolling down and whole again on the way up", async ({ page }) => {
    await open(page, SAMPLE.double);
    const header = page.locator(HEADER);
    const top = () => header.evaluate((element) => element.getBoundingClientRect().top);
    expect(await top()).toBe(0);

    await wheel(page, 900);
    await expect(header).toHaveAttribute("data-slim", "");
    // Slim: the first row has left with the page, only the menu row stays.
    await expect.poll(top).toBeLessThan(0);

    await wheel(page, -150);
    await expect(header).toHaveAttribute("data-up", "");
    await expect.poll(top).toBe(0);

    await wheel(page, 150);
    await expect(header).not.toHaveAttribute("data-up", "");
    await expect.poll(top).toBeLessThan(0);
  });

  test("its own links and buttons do not scroll the page on focus", async ({ page }) => {
    await open(page, SAMPLE.double);
    await wheel(page, 900);
    const y = await page.evaluate(() => window.scrollY);
    expect(y).toBeGreaterThan(100);
    const count = await page.locator("header :is(a, button, summary)").count();
    expect(count).toBeGreaterThan(5);
    let took = 0;
    for (let i = 0; i < count; i++) {
      const focused = await page
        .locator("header :is(a, button, summary)")
        .nth(i)
        .evaluate((element) => {
          if (!element.checkVisibility({ visibilityProperty: true })) return false;
          (element as HTMLElement).focus();
          return document.activeElement === element;
        });
      if (focused) {
        took++;
        expect(await page.evaluate(() => window.scrollY), `focus ${i}`).toBe(y);
      }
    }
    expect(took, "header links that took focus").toBeGreaterThan(0);
  });

  test("a panel hangs under its heading, away from the disc, with 44px balls in fixed columns", async ({
    page,
  }) => {
    await open(page, SAMPLE.newest);
    // A season page marks the Maccabi heading.
    await expect(page.locator("#site-nav [aria-current]")).toHaveText("מכבי תל אביב");
    const box = async (selector: string) => {
      const found = await page.locator(selector).first().boundingBox();
      if (found === null) throw new Error(`no box for ${selector}`);
      return found;
    };
    const heading = (name: string) => `header summary:has-text("${name}")`;
    const panelOf = (name: string) => `header details:has(summary:has-text("${name}")) > div`;

    await page.locator(heading("מכבי תל אביב")).click();
    const first = await box(panelOf("מכבי תל אביב"));
    const firstHeading = await box(heading("מכבי תל אביב"));
    // Its start edge under the heading's start edge, so the panel runs away from the right margin.
    expect(Math.abs(first.x + first.width - (firstHeading.x + firstHeading.width))).toBeLessThan(2);
    for (const ball of await page.locator(`${panelOf("מכבי תל אביב")} a[aria-label]`).all()) {
      const size = await ball.boundingBox();
      expect(size?.width).toBeGreaterThanOrEqual(44);
      expect(size?.height).toBeGreaterThanOrEqual(44);
    }
    // History has football only, seasons three: both rows keep four columns (name, then one cell each).
    const cells = (name: string) =>
      page.locator(`${panelOf("מכבי תל אביב")} li:has(bdi:text-is("${name}")) > *`);
    await expect(cells("ההיסטוריה")).toHaveCount(5);
    await expect(cells("עונות")).toHaveCount(5);

    // The last heading before the symbol: its panel opens away from the disc (to the page's left).
    await page.locator(heading("אוהדים ותרבות")).click();
    const fans = await box(panelOf("אוהדים ותרבות"));
    const fansHeading = await box(heading("אוהדים ותרבות"));
    expect(Math.abs(fans.x - fansHeading.x)).toBeLessThan(2);
    const disc = await box('header a[aria-label^="מכביפדיה"]');
    expect(fans.x).toBeGreaterThan(disc.x + disc.width);

    // A panel with no handball anywhere has no fourth column.
    await page.locator(heading("משחקים")).click();
    await expect(
      page.locator(`${panelOf("משחקים")} li:has(bdi:text-is("חיפוש משחק")) > *`),
    ).toHaveCount(4);
  });

  test("an open menu holds the page still", async ({ page }) => {
    await open(page, SAMPLE.double);
    await wheel(page, 500);
    const y = await page.evaluate(() => window.scrollY);
    await page.locator("header summary", { hasText: "מכבי תל אביב" }).first().click();
    await expect(page.locator("header details[open]")).toHaveCount(1);
    // The browser opens the menu, the page then takes hold of the wheel: a wheel in between scrolls.
    const refused = () =>
      !document.body.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true }));
    await expect.poll(() => page.evaluate(refused)).toBe(true);
    await page.mouse.move(600, 600);
    await page.mouse.wheel(0, 700);
    await page.keyboard.press("PageDown");
    await settled(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    await page.keyboard.press("Escape");
    await expect(page.locator("header details[open]")).toHaveCount(0);
    await wheel(page, 300);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(y);
  });

  test("a contents jump by a 100 ms mouse press, with the whole header showing", async ({
    page,
  }) => {
    await open(page, SAMPLE.double);
    await wheel(page, 900);
    await wheel(page, -150);
    await expect(page.locator(HEADER)).toHaveAttribute("data-up", "");

    const toc = page.getByRole("navigation", { name: "תוכן עניינים" });
    const link = toc.getByRole("link", { name: "משחקים", exact: true });
    // The lines slide down with the header: measured on the way, the press lands beside the entry (T162).
    const at = await restingPoint(page, link);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.waitForTimeout(100); // a real press lasts about this long: that is the test
    await page.mouse.up();
    await settled(page);

    // The heading lands under the header as it stands once the jump is over, or lower when the page
    // ends first: nothing keeps a screen of blank page under the last part (T73).
    const { heading, bottom } = await page.evaluate(() => ({
      heading: document.getElementById("games-heading")?.getBoundingClientRect().top ?? -1,
      bottom: document.querySelector("header")?.getBoundingClientRect().bottom ?? 0,
    }));
    expect(heading).toBeGreaterThanOrEqual(bottom - 1);
    expect(heading).toBeLessThan(await page.evaluate(() => window.innerHeight));
  });
});

test.describe("the header on a phone", () => {
  test.use(screenOptions(390));

  test("goes slim by scrolling: the chips row and the site's name leave", async ({ page }) => {
    await open(page, SAMPLE.double);
    const header = page.locator(HEADER);
    await expect(header).not.toHaveAttribute("data-slim", "");
    await expect(page.getByText("מכביפדיה", { exact: true })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(header).toHaveAttribute("data-slim", "");
    await expect(page.getByText("מכביפדיה", { exact: true })).toBeHidden();
  });

  test("the reading progress runs along the window's top, over the menu, while the contents bar shows", async ({
    page,
  }) => {
    await open(page, SAMPLE.double);
    // The yellow line is the first layer of the header's ground: where it is drawn, and the logo.
    const drawn = () =>
      page.locator(HEADER).evaluate((header) => ({
        line: getComputedStyle(header).backgroundPosition.split(",")[0]?.trim(),
        logo: header.querySelector("img")?.closest("a")?.getBoundingClientRect().top ?? -1,
      }));
    await page.evaluate(() => window.scrollTo(0, 60));
    await expect(page.locator(HEADER)).toHaveAttribute("data-slim", "");
    expect((await drawn()).line).toBe("0px 50px");

    await stickBar(page);
    await expect.poll(async () => (await drawn()).line).toBe("0px 0px");
    expect((await drawn()).logo).toBeGreaterThanOrEqual(4);

    await page.evaluate(() => window.scrollTo(0, 60));
    await expect.poll(async () => (await drawn()).line).toBe("0px 50px");
  });

  test("the open menu shows every section at once, on one screen, with 44px rows and balls in line", async ({
    page,
  }) => {
    await open(page, await SAMPLE.fullGame());
    await page.getByRole("button", { name: "פתיחת התפריט" }).click();
    const nav = page.getByRole("navigation", { name: "תפריט ראשי" });
    for (const name of [
      "עונות",
      "מתקנים",
      "מפעלים",
      "יריבות",
      "תארים",
      "שחקנים",
      "שירים",
      "כרטיסים ומנויים",
      "כרזות",
      "חיפוש משחק",
    ]) {
      const row = nav.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
      await expect(row.getByRole("link")).toHaveCount(4); // the name and three balls
      for (const link of await row.getByRole("link").all()) {
        const box = await link.boundingBox();
        expect(box?.height, name).toBeGreaterThanOrEqual(44);
        expect(box?.width, name).toBeGreaterThanOrEqual(44);
      }
    }
    // The library is not of volleyball.
    const library = nav
      .getByRole("listitem")
      .filter({ has: page.getByText("ספריה", { exact: true }) });
    await expect(library.getByRole("link")).toHaveCount(3);
    await expect(nav.getByText(/^בקרוב: .*סטטיסטיקות/)).toBeVisible();
    // One column per branch down the whole menu, and nothing to fold.
    const starts = await nav
      .getByRole("link", { name: /, כדורסל$/ })
      .evaluateAll((balls) => balls.map((ball) => Math.round(ball.getBoundingClientRect().left)));
    expect(starts).toHaveLength(11);
    expect(new Set(starts).size).toBe(1);
    await expect(nav.locator("summary:visible")).toHaveCount(0);
    const { scrollHeight, clientHeight } = await nav.evaluate((element) => ({
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    }));
    expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
    expect(await sideways(page)).toBe(0);
    expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
  });

  test("a link of the open menu changes the page without a new load, and closes the menu", async ({
    page,
  }) => {
    await open(page, SAMPLE.newest);
    await page.evaluate(() => Object.assign(window, { sameLoad: true }));
    await page.getByRole("button", { name: "פתיחת התפריט" }).click();
    await page.getByRole("link", { name: "שחקנים, כדורסל" }).click();
    await expect(page).toHaveURL(/\/players\?sport=basketball$/);
    await expect(page.getByRole("button", { name: "פתיחת התפריט" })).toBeVisible();
    await expect(page.getByRole("link", { name: "שחקנים, כדורסל" })).toBeHidden();
    expect(await page.evaluate(() => "sameLoad" in window)).toBe(true);
  });

  test("Tab and Shift+Tab stay in the open menu, never reaching the page behind", async ({
    page,
  }) => {
    await open(page, SAMPLE.double);
    await page.getByRole("button", { name: "פתיחת התפריט" }).click();
    await expect(page.getByRole("button", { name: "סגירת התפריט" })).toBeVisible();
    const behind = () =>
      page.evaluate(() => document.activeElement?.closest("#main-content") !== null);
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < 35; i++) {
        await page.keyboard.press(key);
        expect(await behind(), `${key} ${i}`).toBe(false);
      }
    }
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "פתיחת התפריט" })).toBeFocused();
  });
});
