import { expect, type Page, test } from "@playwright/test";
import { SAMPLE } from "./sample";
import { DESKTOP, open, PHONE, sideways } from "./sound";

// The game search on the sample (T13). Football has 19 official games; 7 of them are against
// יהוד החדשה (once הפועל יהוד), the club with the most.
const box = (page: Page) => page.getByRole("region", { name: "החיפוש", exact: true });
const count = (page: Page) =>
  page.getByRole("status").filter({ hasText: /^(\d+ משחקים|משחק אחד)$/ });
const cards = (page: Page) => page.locator('li[id^="found-"]');
const plus = (page: Page, name: string) => box(page).getByRole("button", { name, exact: true });
const word = (page: Page, name: string | RegExp) =>
  box(page).locator("p").first().getByRole("button", { name });
const choices = (page: Page, question: string) =>
  box(page).getByRole("group", { name: question, exact: true });
// The order: a button that says it, and its list.
const order = (page: Page) => page.getByRole("button", { name: /^סדר:/ });
const orders = (page: Page) => page.getByRole("dialog", { name: "סדר" });

test("a part is added from a long list, told in the sentence, and taken off; Back @smoke", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await open(page, "/games");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("חיפוש משחקים");
  await expect(box(page).locator("p").first()).toHaveText("כל המשחקים הרשמיים בכדורגל");
  await expect(count(page)).toHaveText("19 משחקים");
  await expect(cards(page)).toHaveCount(19);
  await expect(page.locator("#site-nav [aria-current]")).toContainText("משחקים");

  await plus(page, "יריבה").click();
  const list = choices(page, "נגד מי?");
  // a long list names only clubs with games
  await expect(list.getByRole("searchbox")).toBeVisible();
  await expect(list.getByRole("button").filter({ hasText: /[^\d]0$/ })).toHaveCount(0);
  await list.getByRole("searchbox", { name: "חיפוש יריבה" }).fill("אין קבוצה כזו");
  await expect(list.getByRole("status")).toHaveText("אין משחקים כאלה עם שאר התנאים");
  await list.getByRole("searchbox", { name: "חיפוש יריבה" }).fill("הפועל יהוד");
  // every name the club had finds it, by the name it has today
  await list.getByRole("button", { name: "יהוד החדשה 7" }).click();
  await expect(page).toHaveURL(/\/games\?opponent=\d+$/);
  await expect(word(page, "יהוד החדשה")).toBeVisible();
  await expect(word(page, "יהוד החדשה")).toBeFocused();
  // "נגד" stands on its club's line
  const before = await box(page)
    .locator("p")
    .first()
    .getByText("נגד", { exact: true })
    .boundingBox();
  const club = await word(page, "יהוד החדשה").boundingBox();
  const middle = (part: { y: number; height: number } | null) =>
    part === null ? Number.NaN : part.y + part.height / 2;
  expect(Math.abs(middle(before) - middle(club))).toBeLessThan(10);
  await expect(list).toBeHidden();
  await expect(plus(page, "יריבה")).toHaveCount(0);
  await expect(count(page)).toHaveText("7 משחקים");
  await expect(cards(page)).toHaveCount(7);
  // the record is the club's own page's: official games only
  const record = page.getByRole("region", { name: "המאזן" });
  await expect(record).toContainText("7");
  const id = new URL(page.url()).searchParams.get("opponent");
  const own = await (await page.request.get(`/api/sports/football/opponents/${id}`)).json();
  const mine = await (
    await page.request.get(`/api/sports/football/games?opponent=${id}&limit=30`)
  ).json();
  const whole = own.views.find((view: { name: string | null }) => view.name === null);
  expect(whole.record).toMatchObject({
    games: mine.record.games,
    wins: mine.record.wins,
    draws: mine.record.draws,
    losses: mine.record.losses,
  });

  await page.goBack();
  await expect(count(page)).toHaveText("19 משחקים");
  await expect(word(page, "יהוד החדשה")).toHaveCount(0);
  await page.goForward();
  await expect(word(page, "יהוד החדשה")).toBeVisible();
  await word(page, "יהוד החדשה").click();
  await choices(page, "נגד מי?").getByRole("button", { name: "הסרה מהמשפט" }).click();
  await expect(page).toHaveURL(/\/games$/);
});

test("a club's wins open the search on those games, past the banner", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await open(page, await SAMPLE.twoNameClub());
  const hero = page.locator("section[aria-labelledby='opponent-title']");
  const link = hero.locator("dl div").filter({ hasText: "ניצחונות" }).first().getByRole("link");
  const wins = Number(await link.textContent());
  await link.click();
  await expect(word(page, "בניצחון")).toBeVisible();
  await expect(cards(page)).toHaveCount(wins);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});

test("kind and competition let go of each other, and the rest open from 'עוד'", async ({
  page,
}) => {
  await open(page, "/games");
  await plus(page, "מפעל").click();
  const list = choices(page, "באיזה מפעל?");
  await list.getByRole("button", { name: /^ליגה \d+/ }).click();
  await expect(page).toHaveURL(/\/games\?kind=league$/);
  await word(page, "בליגה").click();
  await list.getByRole("button", { name: /^גביע הטוטו/ }).click();
  await expect(page).toHaveURL(/\/games\?competition=\d+$/);
  await expect(word(page, "בגביע הטוטו")).toBeVisible();
  await expect(plus(page, "מפעל")).toHaveCount(0);

  await expect(plus(page, "שלב")).toHaveCount(0);
  await plus(page, "עוד").click();
  for (const name of ["שלב", "עשור", "אצטדיון", "מאמן", "הפרש"]) {
    await expect(plus(page, name)).toBeVisible();
  }
  await plus(page, "עשור").click();
  const decades = choices(page, "באיזה עשור?");
  await expect(decades.getByRole("button").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(decades).toBeHidden();
  await expect(plus(page, "עשור")).toBeFocused();

  await box(page).getByRole("button", { name: "ניקוי" }).click();
  await expect(page).toHaveURL(/\/games$/);
});

test("official, the order and the branch are in the address", async ({ page }) => {
  await open(page, "/games");
  const official = box(page).getByRole("button", { name: "רשמיים בלבד" });
  await expect(official.locator("svg")).toHaveCSS("color", "rgb(255, 255, 255)");
  await official.click();
  await expect(page).toHaveURL(/\/games\?official=all$/);
  await expect(official).toHaveAttribute("aria-pressed", "false");
  await expect(official.locator("svg")).toHaveCSS("color", "rgba(0, 0, 0, 0)");
  await expect(box(page).locator("p").first()).toHaveText("כל המשחקים בכדורגל");
  await order(page).click();
  await orders(page).getByRole("link").nth(1).click();
  await expect(orders(page)).toBeHidden();
  await expect(page).toHaveURL(/official=all&sort=old$/);
  await expect(order(page)).toBeFocused();
  await open(page, "/games?opponent=1&result=win");
  await word(page, "בכדורגל").click();
  await choices(page, "איזה ענף?").getByRole("button", { name: "כדורסל" }).click();
  await expect(page).toHaveURL(/\/games\?sport=basketball&result=win$/);
  await expect(word(page, "בכדורסל")).toBeVisible();
});

/** Every answer of a move comes late. */
const slow = (page: Page) =>
  page.route(
    (url) => url.pathname === "/games",
    async (route) => {
      if (route.request().headers().rsc) await new Promise((done) => setTimeout(done, 1500));
      await route.continue();
    },
  );

test("'ניקוי' leaves the focus in the box", async ({ page }) => {
  await open(page, "/games?result=win");
  await box(page).getByRole("button", { name: "ניקוי" }).click();
  await expect(page).toHaveURL(/\/games$/);
  await expect(word(page, "בכדורגל")).toBeFocused();
});

// A press while the last one is still on its way takes its place in the history (Next's router, as on
// the portals): one Back then returns to where the reader started.
test("two quick presses are both in the address, and one Back returns", async ({ page }) => {
  await open(page, "/games");
  await slow(page);
  await plus(page, "תוצאה").click();
  await choices(page, "איך זה נגמר?")
    .getByRole("button", { name: /^ניצחון/ })
    .click();
  await plus(page, "איפה").click();
  await choices(page, "איפה?").getByRole("button", { name: /^חוץ/ }).click();
  await expect(page).toHaveURL(/result=win/);
  await expect(page).toHaveURL(/place=away/);
  await expect(word(page, "בחוץ")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/games$/);
  await expect(word(page, "בחוץ")).toHaveCount(0);
  await expect(count(page)).toHaveText("19 משחקים");
});

test("the order changed by the keyboard on a slow answer keeps the focus", async ({ page }) => {
  await open(page, "/games");
  await slow(page);
  await order(page).focus();
  await page.keyboard.press("Enter");
  // the list opens on the chosen row
  await expect(orders(page).getByRole("link").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByText("מחפשים משחקים…")).toBeVisible();
  await expect(order(page)).toBeFocused();
  await expect(page).toHaveURL(/sort=old$/);
  await expect(page.getByText("מחפשים משחקים…")).toBeHidden();
  await expect(order(page)).toBeFocused();
});

test("with no connection, the failure card comes up where a phone's reader is", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await open(page, "/games");
  await plus(page, "תוצאה").click();
  // Once the choices have slid open: Playwright scrolls the page itself to press what still moves.
  await box(page).evaluate(async (element) => {
    const slides = element.getAnimations({ subtree: true });
    await Promise.allSettled(slides.map(({ finished }) => finished));
    element.scrollIntoView();
  });
  await page.context().setOffline(true);
  await choices(page, "איך זה נגמר?")
    .getByRole("button", { name: /^ניצחון/ })
    .click();
  const retry = page
    .locator("section[aria-labelledby=games]")
    .getByRole("alert")
    .getByRole("button");
  await expect(retry).toBeInViewport({ ratio: 1 });
});

test("a value the branch lacks is as if it was not there, never an error", async ({ page }) => {
  const response = await page.goto("/games?opponent=999999&season=1801&result=win&kind=nope");
  expect(response?.status()).toBe(200);
  await expect(box(page).locator("p").first()).toHaveText(
    "כל המשחקים הרשמיים בכדורגל שנגמרו בניצחון",
  );
});

test("a list that does not arrive says so, and is asked for again", async ({ page }) => {
  const coaches = "**/games/choices/coach**";
  await page.route(coaches, (route) => route.abort());
  await open(page, "/games");
  await plus(page, "עוד").click();
  await plus(page, "מאמן").click();
  const list = choices(page, "מי אימן?");
  await expect(list.getByRole("alert")).toContainText("הרשימה לא נטענה");
  await page.unroute(coaches);
  await list.getByRole("button", { name: "לנסות שוב" }).click();
  await expect(list.getByRole("searchbox")).toBeVisible();
});

test("a slide's button runs its example, and the drawings show a slide each", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/games");
  const banner = page.getByRole("region", { name: "באנר חיפוש המשחקים" });
  await banner.getByRole("button", { name: "שאלה לחימום" }).click();
  await banner.getByRole("link", { name: "לתשובה" }).click();
  await expect(page).toHaveURL(/\/games\?kind=international&place=away&result=win#results$/);
  await expect(word(page, "במפעלים בינלאומיים")).toBeVisible();
  await expect(word(page, "בחוץ")).toBeVisible();
});

test("six parts chosen do not scroll the page sideways at 320", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: PHONE.height });
  const address = "/games?kind=league&stage=final&place=home&result=win&decade=1970&margin=big";
  await open(page, address);
  await expect(box(page).locator("p").first().getByRole("button")).toHaveCount(7);
  expect(await sideways(page)).toBe(0);
});

test.describe("with scripts off", () => {
  test.use({ javaScriptEnabled: false });

  test("the games show, and the short filters and 'עוד' work as links", async ({ page }) => {
    await page.goto("/games");
    await expect(cards(page)).toHaveCount(19);
    await expect(plus(page, "יריבה")).toBeHidden();
    const summary = (name: string) => box(page).locator("summary").getByText(name, { exact: true });
    await summary("תוצאה").click();
    await box(page)
      .getByRole("link", { name: /^ניצחון/ })
      .click();
    await expect(page).toHaveURL(/\/games\?result=win$/);
    await summary("עוד").click();
    await summary("עשור").click();
    await box(page).getByRole("link", { name: /^שנות/ }).first().click();
    await expect(page).toHaveURL(/result=win&decade=\d+$/);
    await order(page).click();
    await orders(page).getByRole("link").nth(1).click();
    await expect(page).toHaveURL(/result=win&decade=\d+&sort=old$/);
  });
});
