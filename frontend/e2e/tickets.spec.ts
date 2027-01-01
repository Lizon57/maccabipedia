import { expect, type Page, test } from "@playwright/test";
import { gamePath, SAMPLE } from "./sample";
import { open } from "./sound";

// The tickets portal on the sample (`backend/tests/sample_items.py`, counted by hand there). Football:
// six tickets of 1976/77 and 2021/22 that have a game or a season, two of them with no game, and one
// season card of 1976/77 and 1993/94. The season has 5 items, the club of game 8255 has 2. Only
// 59485, 23948 and the card have a picture. No season reaches five tickets and football has no
// European ticket here, so its one shelf is the cards'.
const box = (page: Page) => page.getByRole("search", { name: "חיפוש וסינון" });
const found = (page: Page) => page.locator("#results-title");
const cards = (page: Page) => page.locator("#results ul > li");
const shelf = (page: Page, name: string) => page.getByRole("heading", { level: 2, name });

test("with nothing chosen the branch's shelves show; another branch has its own", async ({
  page,
}) => {
  await open(page, "/tickets");
  await expect(page.getByRole("heading", { level: 1, name: "כרטיסים ומנויים" })).toBeAttached();
  await expect(shelf(page, "מנויים")).toBeVisible();
  await expect(page.locator("#results")).toHaveCount(0);
  await expect(page.locator("#site-nav [aria-current]")).toContainText("אוהדים ותרבות");

  await box(page)
    .getByRole("link", { name: /^כדורסל/ })
    .click();
  await expect(page).toHaveURL(/\/tickets\?sport=basketball$/);
  await expect(shelf(page, "לילות אירופיים")).toBeVisible();
  await expect(box(page).getByRole("link", { name: /^כדורסל/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(page.locator("#results")).toHaveCount(0);
});

test("a season and a club give one list; another branch drops the club", async ({ page }) => {
  await open(page, "/tickets?season=1976-77");
  await expect(found(page)).toHaveText("5 כרטיסים ומנויים");
  await expect(cards(page)).toHaveCount(5);

  await open(page, "/tickets");
  await box(page)
    .getByRole("button", { name: /^יריבה:/ })
    .click();
  await page
    .getByRole("dialog", { name: "יריבה" })
    .getByRole("link", { name: "יהוד החדשה" })
    .click();
  await expect(page).toHaveURL(/opponent=\d+#results$/);
  await expect(found(page)).toHaveText("2 כרטיסים");

  await box(page)
    .getByRole("link", { name: /^כדורסל/ })
    .click();
  await expect(page).toHaveURL(/sport=basketball/);
  await expect(page).not.toHaveURL(/opponent=/);
});

test("the search finds by opponent and keeps its focus", async ({ page }) => {
  await open(page, "/tickets");
  const search = box(page).getByRole("searchbox");
  await search.focus();
  await page.keyboard.type("יהוד");
  await expect(found(page)).toHaveText("2 כרטיסים");
  await expect(search).toBeFocused();
});

test("a ticket opens its game; a season card opens its picture; no game, no link", async ({
  page,
}) => {
  await open(page, "/tickets?season=1976-77");
  await expect(cards(page).filter({ hasText: "מנוי" }).getByRole("link")).toHaveAttribute(
    "href",
    /\/collectibles\/64383-/,
  );
  // The sample's two tickets with no game have no picture either.
  const noGame = cards(page).filter({ hasText: "משחק לא רשום" });
  await expect(noGame).toHaveCount(2);
  await expect(noGame.getByRole("link")).toHaveCount(0);

  await cards(page).getByRole("link", { name: "הפועל יהוד" }).click();
  await expect(page).toHaveURL(await gamePath("football", 8256));
});

for (const [from, path, said] of [
  ["a season's page", async () => SAMPLE.double, "5 כרטיסים ומנויים"],
  ["an opponent's page", SAMPLE.twoNameClub, "2 כרטיסים"],
] as const) {
  test(`the tickets tile of ${from} opens the portal with its number`, async ({ page }) => {
    await open(page, await path());
    const tile = page.getByRole("link", { name: /^כרטיס(י משחק|ים ומנויים)/ });
    await expect(tile).toContainText(said.split(" ")[0] ?? "");
    await tile.click();
    await expect(page).toHaveURL(/\/tickets\?.+#results$/);
    await expect(found(page)).toHaveText(said);
  });
}
