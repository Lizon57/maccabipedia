import { expect, type Page, test } from "@playwright/test";
import { gamePath, SAMPLE } from "./sample";
import { axeViolations, open, PHONE, sideways } from "./sound";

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

test("a ticket leads to its game, a season card to its picture; no game, no link", async ({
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
  await expect(cards(page).getByRole("link", { name: "הפועל יהוד" })).toHaveAttribute(
    "href",
    await gamePath("football", 8256),
  );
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

// The viewer (T186): 1976/77 has two pictures of five items, the ticket 59485 and the card.
const viewer = (page: Page) => page.locator("dialog[open]");
const pictured = (page: Page) => page.locator("#results a[data-picture]");
const button = (page: Page, name: string) => viewer(page).getByRole("button", { name });

test("a press opens the viewer; the arrows go on and stop at the ends", async ({ page }) => {
  await open(page, "/tickets?season=1976-77");
  await pictured(page).first().click();
  await expect(viewer(page)).toBeVisible();
  await expect(viewer(page)).toContainText("1 מתוך 2 שבדף");
  const first = await viewer(page).getByRole("heading").textContent();

  await expect(button(page, "התמונה הקודמת")).toHaveAttribute("aria-disabled", "true");
  await button(page, "התמונה הבאה").click();
  await expect(viewer(page)).toContainText("2 מתוך 2 שבדף");
  await expect(viewer(page).getByRole("heading")).not.toHaveText(first ?? "");
  await expect(button(page, "התמונה הבאה")).toHaveAttribute("aria-disabled", "true");
  await expect(button(page, "התמונה הבאה")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(viewer(page)).toContainText("1 מתוך 2 שבדף");
  expect(await axeViolations(page)).toEqual([]);
});

test("the viewer closes by Escape, the dimmed page, its button and Back", async ({ page }) => {
  await open(page, "/tickets?season=1976-77");
  const address = page.url();
  const ticket = pictured(page).first();
  const closed = async () => {
    await expect(viewer(page)).toHaveCount(0);
    await expect(ticket).toBeFocused();
    await expect(page).toHaveURL(address);
  };
  for (const close of [
    () => page.keyboard.press("Escape"),
    () => page.mouse.click(5, 5),
    () => button(page, "סגירה").click(),
    () => page.goBack(),
  ]) {
    await ticket.click();
    await expect(viewer(page)).toBeVisible();
    await close();
    await closed();
  }
  // The entries the viewer added are gone: a filter then Back is one step.
  await page.getByRole("link", { name: "ניקוי הסינון" }).click();
  await expect(page).toHaveURL(/\/tickets$/);
  await page.goBack();
  await expect(page).toHaveURL(address);
});

test("the viewer's button leads to the game, and Back returns to the portal", async ({ page }) => {
  await open(page, "/tickets?season=1976-77");
  const address = page.url();
  const game = viewer(page).getByRole("link", { name: "לעמוד המשחק" });
  for (let at = 0; at < 2; at += 1) {
    await pictured(page).nth(at).click();
    await expect(viewer(page)).toBeVisible();
    if ((await game.count()) > 0) break;
    await page.keyboard.press("Escape");
    await expect(viewer(page)).toHaveCount(0);
  }
  const href = await game.getAttribute("href");
  await game.click();
  await expect(page).toHaveURL(href ?? "");
  await expect(viewer(page)).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(address);
  await expect(viewer(page)).toHaveCount(0);
});

test("a middle click is the browser's", async ({ page, context }) => {
  await open(page, "/tickets?season=1976-77");
  const tab = context.waitForEvent("page");
  await pictured(page).first().click({ button: "middle" });
  await (await tab).close();
  await expect(viewer(page)).toHaveCount(0);
});

test("with text at 200% the viewer fits a phone", async ({ browser }) => {
  const context = await browser.newContext({ viewport: PHONE });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Page.enable");
    await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } });
    await open(page, "/tickets?season=1976-77");
    await pictured(page).first().click();
    await expect(viewer(page)).toBeVisible();
    expect(await sideways(page)).toBe(0);
    const over = await viewer(page).evaluate((dialog) =>
      [...dialog.querySelectorAll("*")]
        .filter((part) => {
          // Hebrew overflows to the left.
          const { left, right } = part.getBoundingClientRect();
          return left < -1 || right > window.innerWidth + 1;
        })
        .map((part) => part.className),
    );
    expect(over).toEqual([]);
    for (const part of [button(page, "סגירה"), button(page, "התמונה הבאה")]) {
      await expect(part).toBeInViewport({ ratio: 1 });
    }
  } finally {
    await context.close();
  }
});

test("a finger's swipe to the right brings the next picture", async ({ browser }) => {
  const context = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await open(page, "/tickets?season=1976-77");
    await pictured(page).first().tap();
    const picture = button(page, "הגדלת התמונה");
    await expect(picture).toBeVisible();
    // The sheet slides in: the finger waits for it.
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    const cdp = await context.newCDPSession(page);
    /** Across the picture; 1: to the right. */
    const swipe = async (way: 1 | -1) => {
      // Each picture has its own height, and so has its sheet.
      const at = await picture.boundingBox();
      if (at === null) throw new Error("no picture");
      const y = at.y + at.height / 2;
      const middle = at.x + at.width / 2;
      const reach = (way * at.width) / 3;
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x === undefined ? [] : [{ x, y }],
        });
      await touch("touchStart", middle - reach);
      for (let step = -2; step <= 3; step += 1) {
        await touch("touchMove", middle + (reach * step) / 3);
      }
      await touch("touchEnd");
    };
    await swipe(1);
    await expect(viewer(page)).toContainText("2 מתוך 2");
    await swipe(-1);
    await expect(viewer(page)).toContainText("1 מתוך 2");
  } finally {
    await context.close();
  }
});

test("Enter on the picture zooms it, and going on ends the zoom", async ({ page }) => {
  await open(page, "/tickets?season=1976-77");
  await pictured(page).first().click();
  const picture = button(page, "הגדלת התמונה");
  await expect(picture).toHaveAttribute("aria-pressed", "false");
  await picture.press("Enter");
  await expect(picture).toHaveAttribute("aria-pressed", "true");
  await button(page, "התמונה הבאה").click();
  await expect(picture).toHaveAttribute("aria-pressed", "false");
});
