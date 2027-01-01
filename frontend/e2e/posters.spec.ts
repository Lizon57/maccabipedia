import { expect, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { open } from "./sound";

// The posters portal on the sample (`backend/tests/sample_items.py`): the tickets' code, so only
// what differs is tried here. Football's 1976/77 has two posters, the club of game 8254 has one,
// and that one (20746) is the only poster with a picture.
const box = (page: Page) => page.getByRole("search", { name: "חיפוש וסינון" });
const found = (page: Page) => page.locator("#results-title");

test("the shelves are the posters' own, with no kind to filter by", async ({ page }) => {
  await open(page, "/posters");
  await expect(page.getByRole("heading", { level: 1, name: "כרזות" })).toBeAttached();
  await expect(page.getByRole("heading", { level: 2, name: "הכרזות הראשונות" })).toBeVisible();
  await expect(box(page).getByRole("link", { name: /^כדורסל/ })).toBeVisible();
  await expect(box(page).getByRole("link", { name: /^(כרטיסים|מנויים)/ })).toHaveCount(0);
  await expect(page.locator("#site-nav [aria-current]")).toContainText("אוהדים ותרבות");
});

for (const [from, path, said] of [
  ["a season's page", async () => SAMPLE.double, "2 כרזות"],
  ["an opponent's page", SAMPLE.oneNameClub, "כרזה אחת"],
] as const) {
  test(`the posters tile of ${from} opens the portal with its number`, async ({ page }) => {
    await open(page, await path());
    const tile = page.getByRole("link", { name: /^כרזות משחק/ });
    await tile.click();
    await expect(page).toHaveURL(/\/posters\?.+#results$/);
    await expect(found(page)).toHaveText(said);
  });
}

test("a press opens the viewer, with the game's button", async ({ page }) => {
  await open(page, "/posters?season=1976-77");
  await page.locator("#results a[data-picture]").first().click();
  const viewer = page.locator("dialog[open]");
  await expect(viewer).toContainText("כרזת המשחק");
  await expect(viewer.getByRole("link", { name: "לעמוד המשחק" })).toBeVisible();
});
