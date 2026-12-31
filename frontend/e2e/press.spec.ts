import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { open } from "./sound";

// What a press looks like, by a finger (T55) and by a mouse (T156): a part sinks while it is pressed and
// comes back, a section slides open and closed, a tab's content rises. Nothing moves for a reader who
// asked for less motion, nor by a key.
// A simulated finger does not set `:active` while it is down, so the press is held by the mouse, on a
// screen that says it has none.

const SEASON = SAMPLE.double;

declare global {
  interface Window {
    /** Every element a script of the page moved, kept as it started: a slow machine reads it late. */
    moved: Element[];
  }
}

const watchMoves = (page: Page) =>
  page.addInitScript(() => {
    window.moved = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      window.moved.push(this);
      return animate.apply(this, args);
    };
  });

async function phone(browser: Browser, { less = false, width = 390 } = {}): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: less ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  await watchMoves(page);
  return page;
}

async function hold(page: Page, part: Locator) {
  await part.scrollIntoViewIfNeeded();
  const box = await part.boundingBox();
  if (box === null) throw new Error("nothing to press");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
}

/** Let go away from it, so that no link opens. */
async function release(page: Page) {
  await page.mouse.move(1, 1);
  await page.mouse.up();
}

const scaleOf = (part: Locator) => part.evaluate((e) => getComputedStyle(e).scale);
/** Whether the press rule holds the part now, by the time it sinks in: it changes at once, so a test
 * that expects no press has nothing to wait for. */
const sinks = (part: Locator) =>
  part.evaluate((e) => getComputedStyle(e).transitionDuration.startsWith("0.06s"));
const timesMoved = (part: Locator) =>
  part.evaluate((e) => window.moved.filter((one) => one === e).length);
const expectStill = (part: Locator) =>
  expect.poll(() => part.evaluate((e) => e.getAnimations().length)).toBe(0);

const section = (page: Page, id: string) => page.locator(`section[aria-labelledby="${id}"]`);
const squad = (page: Page) => section(page, "squad-heading");
const bar = (page: Page) => squad(page).locator("h2").locator("xpath=..");
const fold = (page: Page) => squad(page).locator("[data-fold]");
const content = (page: Page) => squad(page).locator(":scope > div").last();
const game = (page: Page) =>
  section(page, "games-heading").locator("a[href*='/games/']:visible").first();

test.describe("a press on a touch screen", () => {
  test("sinks a card, a row and a small button by their size, and lets go", async ({ browser }) => {
    const page = await phone(browser);
    await open(page, SEASON);
    const parts: [Locator, Locator, string][] = [
      [game(page), game(page), "0.955"],
      [fold(page), bar(page), "0.98"],
      [
        page.getByRole("button", { name: "פתיחת התפריט" }),
        page.getByRole("button", { name: "פתיחת התפריט" }),
        "0.88",
      ],
    ];
    for (const [target, part, scale] of parts) {
      await hold(page, target);
      await expect.poll(() => scaleOf(part)).toBe(scale);
      await release(page);
      await expect.poll(() => scaleOf(part)).toBe("none");
    }
    await page.context().close();
  });

  test("a note's number and a title's legend do not sink what they stand on", async ({
    browser,
  }) => {
    const page = await phone(browser);
    await open(page, SEASON);
    const note = squad(page).locator("li:has(a[href*='/players/']) [data-note]").first();
    const card = squad(page).locator("li:has(a[href*='/players/']):has([data-note])").first();
    const parts: [Locator, Locator][] = [
      [note, card],
      [squad(page).locator("[aria-haspopup]"), bar(page)],
    ];
    for (const [target, under] of parts) {
      await hold(page, target);
      expect(await target.evaluate((e) => e.matches(":active"))).toBe(true);
      expect(await sinks(under)).toBe(false);
      await release(page);
    }
    await page.context().close();
  });

  test("a row opens its player wherever it is pressed: the place, the number, the cups", async ({
    browser,
  }) => {
    const page = await phone(browser);
    for (const [path, rows] of [
      [
        SAMPLE.statsSeason,
        "section[aria-labelledby='leaders-heading'] ol > li:has(a[href*='/players/'])",
      ],
      ["/football/titles", "ol[start='2'] > li:has(a[href*='/players/'])"],
    ] as const) {
      await open(page, path);
      const row = page.locator(`${rows}:visible`).first();
      await row.scrollIntoViewIfNeeded();
      const missed = await row.evaluate((e) =>
        [...e.querySelectorAll("*")]
          .map((part) => part.getBoundingClientRect())
          .filter((box) => box.width > 2 && box.height > 2)
          .map((box) => [box.x + box.width / 2, box.y + box.height / 2] as const)
          .filter(([x, y]) => document.elementFromPoint(x, y)?.closest("a") === null),
      );
      expect(missed).toEqual([]);
    }
    await page.context().close();
  });

  test("a trophy shelf's line sinks on a phone, not on a tablet, where it does not fold", async ({
    browser,
  }) => {
    for (const [width, sunk] of [
      [390, true],
      [820, false],
    ] as const) {
      const page = await phone(browser, { width });
      await open(page, "/football/titles");
      const head = page.locator("xpath=//section/div[h3 and button]").first();
      await hold(page, head);
      expect(await sinks(head)).toBe(sunk);
      await release(page);
      await page.context().close();
    }
  });

  test("a section slides closed and open, and ends as it should", async ({ browser }) => {
    const page = await phone(browser);
    await open(page, SEASON);
    const whole = (await content(page).boundingBox())?.height ?? 0;
    expect(whole).toBeGreaterThan(300);
    await fold(page).tap();
    await expect(content(page)).toBeHidden();
    expect(await timesMoved(content(page))).toBe(1);
    await fold(page).tap();
    await expect(content(page)).toBeVisible();
    await expectStill(content(page));
    expect(await timesMoved(content(page))).toBe(2);
    expect((await content(page).boundingBox())?.height ?? 0).toBeCloseTo(whole, 0);
    // The second press before the first slide ended: it wins, by a finger and by a script.
    await fold(page).tap();
    await fold(page).tap();
    await expectStill(content(page));
    await expect(content(page)).toBeVisible();
    await fold(page).tap();
    await fold(page).evaluate((button: HTMLButtonElement) => button.click());
    await expect(content(page)).toBeVisible();
    await expectStill(content(page));
    expect(await content(page).getAttribute("style")).toBeFalsy();
    await page.context().close();
  });

  test("a tab's content rises", async ({ browser }) => {
    const page = await phone(browser);
    await open(page, SEASON);
    const tab = section(page, "games-heading").locator("[role=tab][aria-selected=false]").first();
    const panel = page.locator(`[id="${await tab.getAttribute("aria-controls")}"]`);
    await tab.tap();
    await expect(panel).toBeVisible();
    expect(await timesMoved(panel)).toBe(1);
    await page.context().close();
  });

  test("moves nothing for a reader who asked for less motion", async ({ browser }) => {
    const page = await phone(browser, { less: true });
    await open(page, SEASON);
    await hold(page, game(page));
    await expect
      .poll(() => game(page).evaluate((e) => getComputedStyle(e).filter))
      .toBe("brightness(0.94)");
    expect(Number(await scaleOf(game(page)))).toBe(1);
    await release(page);
    await fold(page).tap();
    await expect(content(page)).toBeHidden();
    expect(await timesMoved(content(page))).toBe(0);
    await page.context().close();
  });
});

test("a mouse sinks a part and slides a section too, a key does not slide it", async ({ page }) => {
  await watchMoves(page);
  await open(page, SEASON);
  await hold(page, game(page));
  await expect.poll(() => scaleOf(game(page))).toBe("0.955");
  await release(page);
  await fold(page).click();
  await expect(content(page)).toBeHidden();
  expect(await timesMoved(content(page))).toBe(1);
  await fold(page).press("Enter");
  await expect(content(page)).toBeVisible();
  expect(await timesMoved(content(page))).toBe(1);
});
