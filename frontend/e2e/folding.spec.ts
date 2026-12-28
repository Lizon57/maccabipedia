import { expect, type Page, test } from "@playwright/test";
import { entries, jump, landing, press, stickBar, toc } from "./contents";
import { paths } from "./sample";
import { onScreen, open, settled } from "./sound";

const SEASON = paths.season("football", "1976-77");
const SQUAD = 'section[aria-labelledby="squad-heading"] [data-fold]';
const GAMES = 'section[aria-labelledby="games-heading"] [data-fold]';

const closedParts = (page: Page) => page.locator("section[data-closed]");

test.describe("a section folds", () => {
  test("by a mouse click, and the content is hidden though its wrapper is flex @smoke", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 1280);
    try {
      await open(page, SEASON);
      const bar = page.locator(SQUAD);
      await expect(bar).toHaveAttribute("aria-expanded", "true");
      await bar.click();
      await expect(bar).toHaveAttribute("aria-expanded", "false");
      const content = page.locator("section[data-closed] > div").last();
      await expect(content).toBeHidden();
      // The wrapper is `display: flex` when open: only the rule for `[hidden]` hides it.
      expect(await content.evaluate((element) => getComputedStyle(element).display)).toBe("none");
      await bar.click();
      await expect(bar).toHaveAttribute("aria-expanded", "true");
      await expect(closedParts(page)).toHaveCount(0);
    } finally {
      await close();
    }
  });

  test("by a tap", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      // The tiles now fill the first screen at 390: the squad's bar is below it.
      await page.locator(SQUAD).scrollIntoViewIfNeeded();
      await press(page, page.locator(SQUAD), true);
      await expect(page.locator(SQUAD)).toHaveAttribute("aria-expanded", "false");
      await press(page, page.locator(SQUAD), true);
      await expect(page.locator(SQUAD)).toHaveAttribute("aria-expanded", "true");
    } finally {
      await close();
    }
  });

  for (const key of ["Enter", "Space"]) {
    test(`by the ${key} key`, async ({ page }) => {
      await open(page, SEASON);
      const bar = page.locator(SQUAD);
      await bar.focus();
      await page.keyboard.press(key);
      await expect(bar).toHaveAttribute("aria-expanded", "false");
      await page.keyboard.press(key);
      await expect(bar).toHaveAttribute("aria-expanded", "true");
    });
  }

  test("with a bar at least 44px tall to press", async ({ browser }) => {
    for (const width of [390, 1280]) {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, SEASON);
        for (const selector of [SQUAD, GAMES]) {
          await page.locator(selector).evaluate((bar) => bar.scrollIntoView({ block: "center" }));
          // The bar is drawn thinner: its press target reaches 22px above and below its middle.
          const reach = await page.locator(selector).evaluate((button) => {
            const box = button.getBoundingClientRect();
            const x = box.left + box.width / 2;
            const y = box.top + box.height / 2;
            const hits = (dy: number) =>
              document.elementFromPoint(x, y + dy)?.closest("button") === button;
            return hits(-21) && hits(21);
          });
          expect(reach, `${selector} at ${width}`).toBe(true);
        }
      } finally {
        await close();
      }
    }
  });

  test("and a bar closed by the keyboard from far away stays in view", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      const bar = page.locator(GAMES);
      await bar.focus();
      await page.evaluate(() => window.scrollTo(0, 0));
      await settled(page);
      const inView = () =>
        bar.evaluate((element) => {
          const box = element.getBoundingClientRect();
          // A fraction of a pixel under the window's edge is still in it.
          return box.top >= 0 && box.bottom <= window.innerHeight + 1;
        });
      expect(await inView(), "the bar starts out of view").toBe(false);
      await page.keyboard.press("Enter");
      await expect(bar).toHaveAttribute("aria-expanded", "false");
      await expect.poll(inView).toBe(true);
    } finally {
      await close();
    }
  });
});

// On a phone the contents bar shows only once the page has scrolled to its first section, so
// the states keep the games open (with the games closed the page is too short to scroll to the
// bar, and none is drawn).
const STATES = [
  { width: 1280, touch: false, name: "open", closed: [] },
  { width: 1280, touch: false, name: "closed", closed: [SQUAD, GAMES] },
  { width: 390, touch: true, name: "open", closed: [] },
  { width: 390, touch: true, name: "squad closed", closed: [SQUAD] },
] as const;

test.describe("the contents", () => {
  for (const { width, touch, name, closed } of STATES) {
    test(`land each entry's place under the header at ${width}, sections ${name}${name === "open" ? " @smoke" : ""}`, async ({
      browser,
    }) => {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, SEASON);
        const list = await entries(page);
        expect(list.length).toBeGreaterThanOrEqual(5);
        // With sections closed: the entries whose section is closed (the jump must open it), and
        // one that is not (the page is shorter now). With every section open: every entry.
        let toCheck = list;
        if (closed.length > 0) {
          for (const bar of closed) {
            if ((await page.locator(bar).getAttribute("aria-expanded")) === "true") {
              await page.locator(bar).click();
            }
          }
          const inClosed = await page.evaluate(
            (ids) =>
              ids.map((id) => document.getElementById(id)?.closest("section[data-closed]") != null),
            list.map((href) => href.slice(1)),
          );
          const shut = list.filter((_, i) => inClosed[i]);
          const left = list.find((_, i) => !inClosed[i]);
          expect(shut.length, "entries in a closed section").toBeGreaterThan(0);
          toCheck = left === undefined ? shut : [...shut, left];
        }
        for (const href of toCheck) {
          // Every entry from the same start, so one jump never helps the next.
          await page.evaluate(() => window.scrollTo(0, 0));
          await settled(page);
          for (const bar of closed) {
            if ((await page.locator(bar).getAttribute("aria-expanded")) === "true") {
              await page.locator(bar).click();
            }
          }
          // Closing a bar can move the page: the jump starts from the top again.
          await page.evaluate(() => window.scrollTo(0, 0));
          await settled(page);
          await jump(page, href, touch);
          // The page may still be moving for a moment (the header turning slim).
          await expect
            .poll(async () => (await landing(page, href.slice(1))).covered, { message: href })
            .toBe(false);
          await settled(page);
          const { top, height, gap, atEnd } = await landing(page, href.slice(1));
          expect(top, `${href}: in the window`).toBeLessThan(height);
          // Just under the header (healthy gaps are 18 to 128px), or the page ends first (with
          // the games section closed it ends early on purpose).
          expect(atEnd || gap < 150, `${href}: ${gap}px under the header`).toBe(true);
          // Its section is open now if the jump had to open it.
          await expect(page.locator(href)).toBeVisible();
          // Back to open for the next entry.
          while ((await closedParts(page).count()) > 0) {
            await page.evaluate(() => window.scrollTo(0, 0));
            await closedParts(page).first().locator("[data-fold]").click();
          }
        }
      } finally {
        await close();
      }
    });
  }

  test("a jump to the last part stops where the page ends: heading in the window, focused, marked", async ({
    browser,
  }) => {
    // T73: no blank screen is kept under the last part, so a short one cannot reach the top.
    for (const [width, touch] of [
      [1280, false],
      [390, true],
    ] as const) {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, SEASON);
        const last = (await entries(page)).at(-1) ?? "";
        await jump(page, last, touch);
        await settled(page);
        const { top, height, covered, hit } = await landing(page, last.slice(1));
        expect(covered, `${last} at ${width}, under ${hit}`).toBe(false);
        expect(top, `${last} at ${width}: in the window`).toBeLessThan(height);
        expect(
          // The last entry of the sample season is a games tab: the jump focuses the games heading.
          await page.evaluate(() => document.activeElement?.id),
          `${last} at ${width}: focused`,
        ).toBe("games-heading");
        await expect(
          toc(page).locator(`a[href="${last}"][aria-current="location"]`),
        ).not.toHaveCount(0);
      } finally {
        await close();
      }
    }
  });

  test("the page ends right under the last part: no blank screen after it", async ({ browser }) => {
    for (const width of [1280, 390]) {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, SEASON);
        const gap = await page.evaluate(() => {
          const wrap = document.querySelector("nav[aria-label='תוכן עניינים']")?.parentElement;
          const last = wrap?.lastElementChild?.getBoundingClientRect();
          if (last === undefined) return null;
          return document.documentElement.scrollHeight - (last.bottom + window.scrollY);
        });
        expect(gap, `${width}: the contents' wrapper has a last part`).not.toBeNull();
        expect(gap ?? 9999, `${width}: the page's end under the last part`).toBeLessThan(160);
      } finally {
        await close();
      }
    }
  });

  test("Escape closes the contents on a phone", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      await stickBar(page);
      const bar = toc(page).locator("details").first();
      await press(page, bar.locator("summary").first(), true);
      await expect(bar).toHaveAttribute("open", "");
      await page.keyboard.press("Escape");
      await expect(bar).not.toHaveAttribute("open", "");
    } finally {
      await close();
    }
  });
});
