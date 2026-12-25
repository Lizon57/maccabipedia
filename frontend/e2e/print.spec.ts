import { expect, test } from "@playwright/test";
import { paths, playerPath } from "./sample";
import { onScreen, open, wheel } from "./sound";

const SEASON = paths.season("football", "1976-77");

test.describe("on paper", () => {
  test("the header is whole, not slim, though the page was scrolled", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1280);
    try {
      await open(page, SEASON);
      await wheel(page, 900);
      const header = page.locator("header");
      await expect(header).toHaveAttribute("data-slim", "");
      await page.emulateMedia({ media: "print" });
      const styles = await header.evaluate((element) => {
        const style = getComputedStyle(element);
        return { position: style.position, clip: style.clipPath };
      });
      // It scrolls with the page and nothing of it is cut away.
      expect(styles).toEqual({ position: "relative", clip: "none" });
      // At the top of the document, not stuck to the window where it was scrolled.
      // (a pixel of tolerance: the header may start a hair above its box)
      // (polled: the header's own change of looks runs a moment after the media switch)
      await expect
        .poll(() =>
          header.evaluate((el) =>
            Math.abs(el.getBoundingClientRect().top - document.body.getBoundingClientRect().top),
          ),
        )
        .toBeLessThanOrEqual(1);
      await expect(page.getByRole("link", { name: "מכביפדיה, לעמוד הראשי" }).first()).toBeVisible();
    } finally {
      await close();
    }
  });

  test("a phone's slim header prints whole, with the site's name", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      await page.evaluate(() => window.scrollTo(0, 900));
      await expect(page.locator("header")).toHaveAttribute("data-slim", "");
      await expect(page.getByText("מכביפדיה", { exact: true })).toBeHidden();
      await page.emulateMedia({ media: "print" });
      await expect(page.getByText("מכביפדיה", { exact: true })).toBeVisible();
    } finally {
      await close();
    }
  });

  test("a table that scrolls inside prints at its full height", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, await playerPath("football", 8254, "חלוץ"));
      const region = page.locator('section[aria-label="לפי עונה"]');
      // The sample's table is short. On screen only, it is given a small maximum height, so that
      // it scrolls inside as a long career does; the rule for paper must lift that.
      await page.addStyleTag({
        content: '@media screen { section[aria-label="לפי עונה"] { max-block-size: 120px; } }',
      });
      expect(await region.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
      await page.emulateMedia({ media: "print" });
      expect(await region.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
      // Its head and total row are plain rows then, not stuck over the others.
      const positions = await region.evaluate((el) => [
        getComputedStyle(el.querySelector("thead") as Element).position,
        getComputedStyle(el.querySelector("tfoot") as Element).position,
      ]);
      expect(positions).toEqual(["static", "static"]);
    } finally {
      await close();
    }
  });

  test("a closed season of the career prints with its competitions", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1280);
    try {
      await open(page, await playerPath("football", 8254, "חלוץ"));
      const closed = page.locator('tbody[data-open="false"]');
      await expect(closed.first()).toBeAttached();
      const rows = closed.first().locator("tr:not(:first-child)");
      expect(await rows.count()).toBeGreaterThan(0);
      // On screen the closed season shows its own row only.
      await expect(rows.first()).toBeHidden();
      const opener = closed.first().getByRole("button", { name: /^פירוט לפי מסגרת/ });
      await expect(opener).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(rows.first()).toBeVisible();
      // The plus / minus button is no use on paper.
      await expect(opener).toBeHidden();
    } finally {
      await close();
    }
  });

  test("the fold signs and the contents' filler are gone", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1280);
    try {
      await open(page, SEASON);
      await expect(
        page.locator('section[aria-labelledby="squad-heading"] > :first-child svg'),
      ).toBeVisible();
      const filler = () =>
        page.evaluate(() => {
          const wrap = document.querySelector("nav[aria-label='תוכן עניינים']")?.parentElement;
          return wrap?.lastElementChild
            ? getComputedStyle(wrap.lastElementChild).minBlockSize
            : null;
        });
      // On screen the last part is kept as tall as a window, so a jump can put it on top.
      expect(Number.parseFloat(String(await filler()))).toBeGreaterThan(500);
      await page.emulateMedia({ media: "print" });
      await expect(
        page.locator('section[aria-labelledby="squad-heading"] > :first-child svg'),
      ).toBeHidden();
      await expect(page.getByRole("navigation", { name: "תוכן עניינים" })).toBeHidden();
      expect(Number.parseFloat(String(await filler())) || 0).toBe(0);
    } finally {
      await close();
    }
  });
});
