import { expect, type Page, test } from "@playwright/test";
import { gamePath, paths, SAMPLE } from "./sample";
import { expectSound, open, PHONE } from "./sound";

// The competitions list (T134) on the sample, and the links that lead to a competition's page.
// Football has 4 competitions (3 local, 1 international), basketball 4 (2 and 2), volleyball 6
// (3 and 3); volleyball's ליגה ב has one game, and a title.
const group = (page: Page, name: string) => page.getByRole("region", { name });
const cards = (page: Page) => page.locator("main li h3 a");

test("every card of every branch opens a living page @smoke", async ({ page, request }) => {
  for (const [sport, local, international] of [
    ["football", 3, 1],
    ["basketball", 2, 2],
    ["volleyball", 3, 3],
  ] as const) {
    await open(page, paths.competitions({ sport }));
    await expect(group(page, "מפעלים מקומיים").locator("h3 a")).toHaveCount(local);
    await expect(group(page, "מפעלים בינלאומיים").locator("h3 a")).toHaveCount(international);
    const links = await cards(page).evaluateAll((all) => all.map((a) => a.getAttribute("href")));
    for (const href of links) {
      expect(href).toMatch(new RegExp(`^/${sport}/competitions/\\d+$`));
      expect((await request.get(href ?? "")).status(), href ?? "").toBe(200);
    }
  }
});

test("a card says the seasons and the titles, and the branch tabs change the list", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await expectSound(page, paths.competitions());
  await expect(page.getByRole("heading", { level: 1, name: "מפעלים" })).toBeVisible();
  await expect(page.locator("#site-nav [aria-current]")).toContainText("מכבי תל אביב");
  const league = page.locator("main li", { has: page.getByRole("link", { name: "ליגה לאומית" }) });
  await expect(league).toContainText(/1\s*זכייה/);
  await page.getByRole("navigation", { name: "ענף" }).getByRole("link", { name: "כדורעף" }).click();
  await expect(page).toHaveURL(/\/competitions\?sport=volleyball$/);
  await expect(cards(page)).toHaveCount(6);
  await cards(page).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "ליגת העל" })).toBeVisible();
});

test("one kind of competition, and the most titles first (T200)", async ({ page }) => {
  await open(page, paths.competitions());
  const choose = async (list: string, from: string, to: string) => {
    await page.getByRole("button", { name: `${list}: ${from}` }).click();
    await page.getByRole("dialog", { name: list }).getByRole("link", { name: to }).click();
  };
  await choose("מפעל", "הכול", "בינלאומי");
  await expect(page).toHaveURL(/\/competitions\?kind=international#results$/);
  await expect(cards(page)).toHaveCount(1);
  await expect(group(page, "מפעלים מקומיים")).toHaveCount(0);
  await choose("סדר", "הכי הרבה משחקים", "הכי הרבה זכיות");
  await expect(page).toHaveURL(/kind=international&sort=won/);
  await choose("מפעל", "בינלאומי", "הכול");
  // the State Cup, won three times, before the league with more games
  await expect(cards(page).first()).toHaveText("גביע המדינה");
});

test("a game's competition and a season's games lead to its page", async ({ page }) => {
  await open(page, await SAMPLE.fullGame());
  const line = page.locator("main section").first().getByRole("link", { name: "ליגה לאומית" });
  const href = await line.first().getAttribute("href");
  expect(href).toMatch(/^\/football\/competitions\/\d+$/);
  await open(page, SAMPLE.double);
  const heading = page.getByRole("heading", { level: 3, name: /ליגה לאומית/ });
  const own = heading.getByRole("link", { name: "ליגה לאומית" });
  await expect(own).toHaveAttribute("href", href ?? "");
  await own.click();
  await expect(page.getByRole("heading", { level: 1, name: "ליגה לאומית" })).toBeVisible();
});

test("a friendly's competition is plain text", async ({ page }) => {
  await open(page, await gamePath("football", 23838));
  await expect(page.locator('main a[href*="/competitions/"]')).toHaveCount(0);
});
