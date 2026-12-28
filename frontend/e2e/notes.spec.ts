// Footnotes (T103) on the sample: a number in the page, its note told beside the page while the
// number is on the screen (the margin of a wide window, a toast elsewhere), and the list at the end.
import { expect, type Page, test } from "@playwright/test";
import { gamePath, paths, playerPath } from "./sample";
import { axeViolations, onScreen, open, UNBUILT_ENTRIES } from "./sound";

const SEASON = paths.season("football", "1976-77");
const LIST = 'section[aria-labelledby="notes-heading"]';
const mark = (page: Page, number: number) => page.locator(`#note-ref-${number}`);
const bubble = (page: Page) => page.getByRole("button", { name: /^הער(ה|ות) .* במסך:/ });
const panel = (page: Page) => page.getByRole("dialog", { name: "הערות במסך" });
/** The notes in the margin: hidden from assistive technology, so found by their element. */
const margin = (page: Page) => page.locator("main ul[aria-hidden='true'] > li");

/** Puts a number in the middle of the window. */
const show = (page: Page, number: number) =>
  mark(page, number).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

test.describe("on a phone", () => {
  test("a toast tells the note on the screen, opens, and gives the focus back @smoke", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      await expect(bubble(page)).toHaveCount(0); // no number on the first screen
      await show(page, 1);
      await expect(bubble(page)).toBeVisible();
      await expect(margin(page).first()).toBeHidden();
      expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
      const words = await page.locator(`${LIST} li`).first().locator("span").innerText();
      await bubble(page).tap();
      await expect(panel(page)).toContainText(words);
      // Nothing is blocked: the page still scrolls, and the X has the focus.
      await expect(page.getByRole("button", { name: "סגירה" })).toBeFocused();
      expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(panel(page)).toHaveCount(0);
      await expect(bubble(page)).toBeFocused();
    } finally {
      await close();
    }
  });

  test("a press on the number opens the toast, and it goes when the number leaves", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      await show(page, 1);
      await expect(bubble(page)).toBeVisible();
      await mark(page, 1).tap();
      await expect(panel(page)).toBeVisible();
      await page.keyboard.press("Escape");
      await bubble(page).tap();
      await expect(page.getByRole("button", { name: "סגירה" })).toBeFocused();
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(panel(page)).toHaveCount(0);
      await expect(bubble(page)).toHaveCount(0);
      // The bubble that would take the focus back is gone: the number it told, in the page, does.
      await expect(page.locator(`[id^="note-ref-"]:focus`)).toHaveCount(1);
    } finally {
      await close();
    }
  });
});

for (const [name, path] of [
  ["a season page, under the contents", async () => SEASON],
  ["a game page, at the top of the margin", () => gamePath("football", 8254)],
  ["a player page, at the top of the margin", () => playerPath("football", 8254, "חלוץ")],
] as const) {
  test(`the margin of ${name}, tells the notes on the screen`, async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1536);
    try {
      await open(page, await path());
      await show(page, 1);
      const note = margin(page).filter({ hasText: /^1/ });
      await expect(note).toBeVisible();
      await expect(bubble(page)).toBeHidden();
      // In the free margin: beside the content column, whole in the window, under the contents.
      const box = await note.boundingBox();
      const column = await page.locator(LIST).boundingBox();
      const lines = page.getByRole("navigation", { name: "תוכן עניינים" }).locator("ol").first();
      const above = (await lines.count()) > 0 ? await lines.boundingBox() : null;
      if (box === null || column === null) throw new Error("not drawn");
      expect(box.x).toBeGreaterThan(column.x + column.width);
      expect(box.x + box.width).toBeLessThanOrEqual(1536);
      expect(box.width).toBeGreaterThan(120);
      expect(box.y + box.height).toBeLessThanOrEqual(900);
      // Its words show, not only the number, and under the mouse all of them do, clear of the header.
      const words = note.locator("> span");
      const sentence = await page.locator(`${LIST} li`).first().locator("span").innerText();
      await expect(words.nth(1)).toBeVisible();
      await expect(words.nth(1)).toHaveText(sentence);
      await note.hover();
      await expect(words.nth(2)).toBeVisible();
      const whole = await words.nth(2).boundingBox();
      const header = await page.locator("header").evaluate((el) => {
        // The slim header's box is taller than what it draws: the root's padding is what it covers.
        const covered = getComputedStyle(document.documentElement).scrollPaddingBlockStart;
        return el.hasAttribute("data-slim") ? Number.parseFloat(covered) - 24 : 0;
      });
      expect(whole?.y ?? 0).toBeGreaterThanOrEqual(header);
      if (above !== null) expect(box.y).toBeGreaterThanOrEqual(above.y + above.height);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(note).toHaveCount(0);
    } finally {
      await close();
    }
  });
}

test("a narrow margin shows the number alone, and the whole note under the mouse", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 1280);
  try {
    await open(page, SEASON);
    await show(page, 1);
    const note = margin(page).filter({ hasText: /^1/ });
    await expect(note).toBeVisible();
    const words = page.locator(`${LIST} li`).first().locator("span");
    const text = note.getByText(await words.innerText()).last();
    await expect(text).toBeHidden();
    await note.hover();
    await expect(text).toBeVisible();
    await page.mouse.move(600, 300);
    await expect(text).toBeHidden();
    // A press on the number in the page does the same, until the next press anywhere.
    await mark(page, 1).click();
    await expect(text).toBeVisible();
    await page.mouse.click(600, 300);
    await expect(text).toBeHidden();
  } finally {
    await close();
  }
});

test("at the top of a narrow margin the whole note opens downwards, clear of the header", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 1280);
  try {
    await open(page, await gamePath("football", 8254));
    await show(page, 1);
    const note = margin(page).filter({ hasText: /^1/ });
    await note.hover();
    const whole = note.locator("> span").nth(2);
    await expect(whole).toBeVisible();
    const top = (await whole.boundingBox())?.y ?? -1;
    expect(top).toBeGreaterThanOrEqual(((await note.boundingBox())?.y ?? 0) - 1);
  } finally {
    await close();
  }
});

test("an old note left alone on the screen is not told again", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 390);
  try {
    await open(page, SEASON);
    const [first, second] = await Promise.all(
      [1, 2].map((number) =>
        mark(page, number).evaluate((el) => el.getBoundingClientRect().top + window.scrollY),
      ),
    );
    if (first === undefined || second === undefined) throw new Error("no numbers");
    // Both on the screen: the second is told. Then only the first is left, at the window's end.
    await page.evaluate((y) => window.scrollTo(0, y), second - 700);
    await expect(bubble(page)).toHaveAccessibleName(/^הערות 1, 2 במסך: ./);
    await page.evaluate((y) => window.scrollTo(0, y), first - 780);
    await expect(bubble(page)).toHaveAccessibleName(/^הערה 1 במסך:/);
    // At once, not after a while: words that open again would fold away by themselves.
    await expect(bubble(page)).toHaveAccessibleName(/^הערה 1 במסך:$/, { timeout: 1000 });
  } finally {
    await close();
  }
});

test("Enter on a number goes to the list, and the list leads back, even into a closed section", async ({
  page,
}) => {
  await open(page, SEASON);
  await mark(page, 1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#note-1")).toBeFocused();
  await expect(page.locator("#note-1")).toBeInViewport();
  await page.locator('section[aria-labelledby="squad-heading"] [data-fold]').click();
  await expect(mark(page, 1)).toBeHidden();
  await page.getByRole("link", { name: "חזרה למקום של הערה 1 בעמוד" }).click();
  await expect(mark(page, 1)).toBeFocused();
  await expect(mark(page, 1)).toBeInViewport();
});

test("the list has every number of the page, once each and in reading order", async ({ page }) => {
  await open(page, SEASON);
  const numbers = await page.locator('[id^="note-ref-"]').allInnerTexts();
  expect(numbers.length).toBeGreaterThan(1);
  expect(numbers).toEqual(numbers.map((_, index) => String(index + 1)));
  await expect(page.locator(`${LIST} li`)).toHaveCount(numbers.length);
});

test("on paper only the list is left", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 390);
  try {
    await open(page, SEASON);
    await show(page, 1);
    await expect(bubble(page)).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(bubble(page)).toBeHidden();
    await expect(page.locator(LIST)).toBeVisible();
  } finally {
    await close();
  }
});
