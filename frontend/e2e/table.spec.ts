import { expect, test } from "@playwright/test";
import { gamePath, playerPath } from "./sample";
import { onScreen, open } from "./sound";

const PLAYER = () => playerPath("football", 8254, "חלוץ");
const SEASON_VIEW = 'section[aria-label="לפי עונה"]';

test.describe("the scroll hint", () => {
  test("shows while a table overflows, and hides once its box is wide enough", async ({
    browser,
  }) => {
    const seen: Record<number, boolean> = {};
    for (const width of [390, 768, 1280]) {
      const { page, close } = await onScreen(browser, width);
      try {
        await open(page, await PLAYER());
        const region = page.locator(SEASON_VIEW);
        const overflows = await region.evaluate((el) => el.scrollWidth > el.clientWidth);
        const hint = region.locator("xpath=preceding-sibling::p");
        seen[width] = await hint.isVisible();
        // The hint is there exactly while there is something to scroll to.
        expect(seen[width], `hint at ${width}`).toBe(overflows);
        if (width === 390) expect(overflows, "overflow at 390").toBe(true);
      } finally {
        await close();
      }
    }
    expect(seen[1280]).toBe(false);
  });

  test("follows a resize and a tab change, measured when the page has drawn", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, await gamePath("basketball", 55558));
      const region = page.getByRole("region", { name: /^סטטיסטיקה מכבי/ });
      const hint = region.locator("xpath=preceding-sibling::p");
      // The hint is shown in the server markup: only the measuring hides it.
      await expect(region).toHaveAttribute("data-fits", "");
      await expect(hint).toBeHidden();
      await page.setViewportSize({ width: 768, height: 900 });
      await expect(hint).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(hint).toBeHidden();
      // The other team's table was hidden while the page loaded: it is measured when it opens.
      await page.getByRole("tab").nth(1).click();
      const other = page.getByRole("region", { name: /^סטטיסטיקה (?!מכבי)\S/ });
      await expect(other).toHaveAttribute("data-fits", "");
      await expect(other.locator("xpath=preceding-sibling::p")).toBeHidden();
    } finally {
      await close();
    }
  });

  test("prints no hint, in a table never measured", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, await gamePath("basketball", 55558));
      const region = page.getByRole("region", { name: /^סטטיסטיקה מכבי/ });
      await region.evaluate((el) => el.removeAttribute("data-fits"));
      const hint = region.locator("xpath=preceding-sibling::p");
      await page.setViewportSize({ width: 768, height: 900 });
      await expect(hint).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(hint).toBeHidden();
    } finally {
      await close();
    }
  });

  test("hides once a table fits, though the window is narrow", async ({ browser }) => {
    // The basketball table keeps no minimum width on a phone: it fits its box there.
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, await gamePath("basketball", 55558));
      const region = page.getByRole("region", { name: /^סטטיסטיקה מכבי/ });
      expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expect(region.locator("xpath=preceding-sibling::p")).toBeHidden();
    } finally {
      await close();
    }
  });

  test("shows for the basketball table at 768, where it keeps its width and scrolls", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 768);
    try {
      await open(page, await gamePath("basketball", 55558));
      const region = page.getByRole("region", { name: /^סטטיסטיקה מכבי/ });
      expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
      await expect(region.locator("xpath=preceding-sibling::p")).toBeVisible();
    } finally {
      await close();
    }
  });
});

test.describe("a table taller than the window", () => {
  test("keeps its head, its total row and its first column in view", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, await PLAYER());
      const region = page.locator(SEASON_VIEW);
      // The sample's tables are short: the table's own maximum height is made small, so that it
      // scrolls inside as a long career does.
      await region.evaluate((el) => {
        el.style.maxBlockSize = "130px";
      });
      expect(await region.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
      expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
      // To the far end, down and sideways (right to left: the scroll goes negative).
      await region.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
        el.scrollLeft = -(el.scrollWidth - el.clientWidth);
      });
      const gap = await region.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const edge = (selector: string) =>
          el.querySelector(selector)?.getBoundingClientRect() ?? null;
        const head = edge("thead th");
        const total = edge("tfoot th");
        // The first column of a body row, after both scrolls.
        const first = el.querySelector("tbody th")?.getBoundingClientRect() ?? null;
        if (head === null || total === null || first === null) return null;
        return {
          head: Math.abs(head.top - (box.top + el.clientTop)),
          total: Math.abs(total.bottom - (box.top + el.clientTop + el.clientHeight)),
          first: Math.abs(first.right - (box.left + el.clientLeft + el.clientWidth)),
        };
      });
      expect(gap).not.toBeNull();
      expect(gap?.head).toBeLessThanOrEqual(1);
      expect(gap?.total).toBeLessThanOrEqual(1);
      expect(gap?.first).toBeLessThanOrEqual(1);
    } finally {
      await close();
    }
  });
});

// Game 53932 (the sample's 2011/12 game with two full lines, one with a long name) is wider than a
// phone with no help: it scrolls inside its box and shows its hint.
test("the basketball table of 53932 overflows at 390 and shows its hint", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 390);
  try {
    await open(page, await gamePath("basketball", 53932));
    const region = page.getByRole("region", { name: /^סטטיסטיקה מכבי/ });
    expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await expect(region.locator("xpath=preceding-sibling::p")).toBeVisible();
  } finally {
    await close();
  }
});

test.describe("the basketball table", () => {
  for (const [width, game] of [
    [768, 55558],
    [390, 53932],
  ] as const) {
    test(`keeps the name column where the number column ends, scrolled, at ${width}`, async ({
      browser,
    }) => {
      const { page, close } = await onScreen(browser, width);
      try {
        // 53932 has every stat column, as the real table does: wide on a phone with no help, and
        // the number and the name keep the room they need.
        await open(page, await gamePath("basketball", game));
        const region = page.getByRole("region", { name: /^סטטיסטיקה מכבי/ });
        await region.evaluate((el) => {
          el.scrollLeft = -(el.scrollWidth - el.clientWidth);
        });
        await expect(region).toHaveAttribute("data-scrolled", "");
        const edges = await region.evaluate((el) => {
          const [number, name] = [...(el.querySelectorAll("tbody tr")[0]?.children ?? [])].slice(
            0,
            2,
          );
          const box = el.getBoundingClientRect();
          if (number === undefined || name === undefined) return null;
          const n = number.getBoundingClientRect();
          const m = name.getBoundingClientRect();
          return {
            apart: Math.abs(m.right - n.left),
            numberAtEdge: Math.abs(n.right - (box.right - el.clientLeft)),
            nameInside: m.left >= box.left - 1,
          };
        });
        expect(edges).not.toBeNull();
        expect(edges?.apart).toBeLessThanOrEqual(1.5);
        expect(edges?.numberAtEdge).toBeLessThanOrEqual(1.5);
        expect(edges?.nameInside).toBe(true);
      } finally {
        await close();
      }
    });
  }
});
