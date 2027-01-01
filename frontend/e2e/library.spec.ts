import { expect, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { open } from "./sound";

// The library on the sample (`backend/tests/sample_library.py`): six invented items, four of
// football on the three shelves.
const tiles = (page: Page, shelf: string) =>
  page.getByRole("region", { name: shelf, exact: true }).getByRole("listitem");

test("the shelves of a branch, and the two chips", async ({ page }) => {
  await open(page, "/library");
  await expect(page.getByRole("heading", { level: 1, name: "הספריה הצהובה" })).toBeAttached();
  for (const name of ["ביוגרפיות", "על המועדון", "סקירות עונה"]) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await expect(tiles(page, "ביוגרפיות")).toHaveCount(2);
  await expect(page.locator("#site-nav [aria-current]")).toContainText("אוהדים ותרבות");

  const box = page.getByRole("search", { name: "חיפוש וסינון" });
  await expect(box.getByRole("searchbox")).toHaveCount(0);
  await expect(box.getByRole("link")).toHaveText(["כדורגל 4", "כדורסל 2"]);
  await box.getByRole("link", { name: /^כדורסל/ }).click();
  await expect(page).toHaveURL(/\/library\?sport=basketball$/);
  await expect(tiles(page, "ביוגרפיות")).toHaveCount(1);
  await expect(tiles(page, "על המועדון")).toHaveCount(0);
});

test("a tile opens the book, which leads to its player", async ({ page }) => {
  await open(page, "/library");
  await page.getByRole("link", { name: "ספר של חלוץ" }).click();
  await expect(page).toHaveURL(new RegExp(`${await SAMPLE.libraryItem()}$`));
  await expect(page.getByRole("heading", { level: 1, name: "ספר של חלוץ" })).toBeVisible();
  await expect(page.getByText("ספר · ביוגרפיה")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "על הספר" })).toBeVisible();
  await expect(page.locator("main blockquote")).toContainText("משפט לדוגמה");
  await expect(tiles(page, "עוד ביוגרפיות")).toHaveCount(1);
  await page.getByRole("link", { name: /חלוץ במכבי/ }).click();
  await expect(page).toHaveURL(new RegExp(`${await SAMPLE.striker()}$`));
});
