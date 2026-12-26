import { expect, type Locator, type Page, test } from "@playwright/test";
import { paths, playerPath, songPage, songPath } from "./sample";
import { open, ready, settled, wheel } from "./sound";

const SEASON = paths.season("football", "1976-77");
// The season also has the leaders, whose tabs carry the same words.
const games = (page: Page) => page.locator('section[aria-labelledby="games-heading"]');

/** A place on the page to compare after coming back: the window's scroll and a link's top. */
async function placeOf(link: Locator) {
  return await link.evaluate((element) => ({
    scroll: Math.round(window.scrollY),
    top: Math.round(element.getBoundingClientRect().top),
  }));
}

async function pressLink(link: Locator): Promise<void> {
  const href = await link.getAttribute("href");
  await link.click();
  await expect(link.page()).toHaveURL(new RegExp(`${href}$`));
}

test.describe("Back and Forward", () => {
  for (const [kind, tab, card] of [
    ["a league game", "ליגה", 4],
    ["a cup game", "גביע", 0],
  ] as const) {
    test(`from ${kind} keep the season's tab and the card's place @smoke`, async ({ page }) => {
      await open(page, SEASON);
      await games(page).getByRole("tab", { name: tab }).click();
      const link = games(page)
        .getByRole("tabpanel", { name: tab })
        .locator('a[href^="/football/games/"]')
        .nth(card);
      await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
      await settled(page);
      const before = await placeOf(link);
      expect(before.scroll).toBeGreaterThan(300);

      await pressLink(link);
      await expect(page.getByRole("heading", { level: 1 })).not.toContainText("עונת");
      await page.goBack();
      await ready(page);
      await expect(page).toHaveURL(new RegExp(`${SEASON}$`));
      await expect(games(page).getByRole("tab", { name: tab })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await settled(page);
      expect(await placeOf(link)).toEqual(before);

      // Forward and Back again: the same place.
      await page.goForward();
      await expect(page).not.toHaveURL(new RegExp(`${SEASON}$`));
      await page.goBack();
      await settled(page);
      await expect(games(page).getByRole("tab", { name: tab })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(await placeOf(link)).toEqual(before);
    });
  }

  test("from a player's season row keep the open seasons and the place", async ({ page }) => {
    await open(page, await playerPath("football", 8254, "חלוץ"));
    const openers = page.getByRole("button", { name: /^פירוט לפי מסגרת/ });
    const first = openers.first();
    const second = openers.nth(1);
    // The newest season starts open and the older one closed: turn both over.
    const firstWas = await first.getAttribute("aria-expanded");
    const secondWas = await second.getAttribute("aria-expanded");
    expect(firstWas).not.toBe(secondWas);
    await first.click();
    await second.click();
    await expect(first).toHaveAttribute("aria-expanded", String(firstWas !== "true"));
    await expect(second).toHaveAttribute("aria-expanded", String(secondWas !== "true"));

    const row = page.locator('tbody a[href^="/football/seasons/"]').nth(1);
    await row.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await wheel(page, 40);
    const before = await placeOf(row);
    await pressLink(row);
    await page.goBack();
    await ready(page);
    await expect(page.getByRole("tab", { name: "לפי עונה" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(first).toHaveAttribute("aria-expanded", String(firstWas !== "true"));
    await expect(second).toHaveAttribute("aria-expanded", String(secondWas !== "true"));
    await settled(page);
    expect(await placeOf(row)).toEqual(before);
  });
});

test("a player's chosen view is still chosen after a menu link and Back", async ({ page }) => {
  const player = await playerPath("football", 8254, "חלוץ");
  await open(page, player);
  const byCompetition = page.getByRole("tab", { name: "לפי מסגרת" });
  await byCompetition.click();
  await expect(byCompetition).toHaveAttribute("aria-selected", "true");
  // Away by a link of the menu (a new visit), then Back.
  const season = paths.season("football", "2021-22");
  await page.locator("header summary", { hasText: "מכבי תל אביב" }).first().click();
  await page.getByRole("navigation", { name: "תפריט ראשי" }).locator(`a[href="${season}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${season}$`));
  await page.goBack();
  await ready(page);
  await expect(page).toHaveURL(new RegExp(`${player}$`));
  await expect(page.getByRole("tab", { name: "לפי מסגרת" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("tabpanel", { name: "לפי מסגרת" })).toBeVisible();
});

test("the career's second view keeps the place of its table after Back (T77)", async ({ page }) => {
  const player = await playerPath("football", 8254, "חלוץ");
  const shrink = () =>
    page.addStyleTag({
      content: "section[aria-label='לפי מסגרת'] { max-block-size: 70px !important; }",
    });
  await open(page, player);
  await shrink();
  await page.getByRole("tab", { name: "לפי מסגרת" }).click();
  const region = page.locator("section[aria-label='לפי מסגרת']");
  await region.evaluate((el) => {
    el.scrollTop = 20;
  });
  const kept = await region.evaluate((el) => el.scrollTop);
  expect(kept).toBeGreaterThan(0);
  await settled(page);
  const season = paths.season("football", "2021-22");
  await page.locator("header summary", { hasText: "מכבי תל אביב" }).first().click();
  await page.getByRole("navigation", { name: "תפריט ראשי" }).locator(`a[href="${season}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${season}$`));
  await page.goBack();
  await ready(page);
  await shrink();
  await expect(page.getByRole("tab", { name: "לפי מסגרת" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(await region.evaluate((el) => el.scrollTop)).toBe(kept);
});

test.describe("a new visit and a reload start open", () => {
  /** Close the squad section and choose the cup: what a reader leaves behind. */
  async function leaveTraces(page: Page): Promise<void> {
    await page.locator('section[aria-labelledby="squad-heading"] [data-fold]').click();
    await expect(page.locator("section[data-closed]")).toHaveCount(1);
    await games(page).getByRole("tab", { name: "גביע" }).click();
    await expect(games(page).getByRole("tab", { name: "גביע" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  }

  async function expectStartsOpen(page: Page): Promise<void> {
    await expect(page.locator("section[data-closed]")).toHaveCount(0);
    await expect(games(page).getByRole("tab", { name: "ליגה" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  }

  test("a reload", async ({ page }) => {
    await open(page, SEASON);
    await leaveTraces(page);
    await page.reload();
    await ready(page);
    await expectStartsOpen(page);
  });

  test("a new visit by a link", async ({ page }) => {
    await open(page, SEASON);
    await leaveTraces(page);
    // To the next season by its link and back by the previous one's: a new visit, not Back.
    await page
      .getByRole("navigation", { name: "עונות סמוכות" })
      .first()
      .getByRole("link")
      .last()
      .click();
    await expect(page).toHaveURL(/1993-94$/);
    // The old page's `data-hydrated` stays through a link: wait for the new season's heading.
    await expect(page.getByRole("heading", { level: 1 })).toContainText("עונת 1993/94");
    await page
      .getByRole("navigation", { name: "עונות סמוכות" })
      .first()
      .getByRole("link")
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`${SEASON}$`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText("עונת 1976/77");
    await expectStartsOpen(page);
  });
});

// Back after a link to a place on the same page (`#`): such a link makes a history entry of its own,
// and Back onto it must bring the page back, not only the address.
test.describe("Back after a link to a place on the page", () => {
  /** Away by a link of the menu (a router link, a new visit), to a page with another h1. */
  async function leaveBySiteLink(page: Page): Promise<void> {
    const other = paths.season("football", "2021-22");
    await page.locator("header summary", { hasText: "מכבי תל אביב" }).first().click();
    await page
      .getByRole("navigation", { name: "תפריט ראשי" })
      .locator(`a[href="${other}"]`)
      .click();
    await expect(page).toHaveURL(new RegExp(`${other}$`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText("2021");
  }

  test("the skip link: Back brings the season page back, not only its address", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, SEASON);
    const title = await page.getByRole("heading", { level: 1 }).innerText();
    await page.keyboard.press("Tab");
    const skip = page.locator("a.skip-link");
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
    await expect(page.locator("main")).toBeFocused();
    // The same link pressed again.
    await skip.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();

    await leaveBySiteLink(page);
    await page.goBack();
    await ready(page);
    await expect(page).toHaveURL(new RegExp(`${SEASON}#main-content$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  });

  test("a song's notes and sources: Back brings the song back, then goes line by line", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const song = await songPage(900001);
    const note = song.stanzas.flat().flatMap((line) => line.notes)[0];
    expect(note, "the sample's first song has a note on a line").toBeDefined();
    const address = await songPath(900001);
    await open(page, address);
    const title = await page.getByRole("heading", { level: 1 }).innerText();

    await page.locator(`#note-ref-${note}`).click();
    await expect(page).toHaveURL(new RegExp(`#note-${note}$`));
    await page.locator(`#note-${note} a[href="#note-ref-${note}"]`).click();
    await expect(page).toHaveURL(new RegExp(`#note-ref-${note}$`));

    const mark = page.locator('a[id^="source-ref-"]').first();
    const number = ((await mark.getAttribute("id")) ?? "").replace("source-ref-", "");
    expect(number, "the sample's first song has a source mark").not.toBe("");
    await mark.click();
    await expect(page).toHaveURL(new RegExp(`#source-${number}$`));
    await page.locator(`#source-${number} a[href="#source-ref-${number}"]`).click();
    await expect(page).toHaveURL(new RegExp(`#source-ref-${number}$`));

    await leaveBySiteLink(page);
    await page.goBack();
    await ready(page);
    await expect(page).toHaveURL(new RegExp(`${address}#source-ref-${number}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`#source-${number}$`));
    await expect(page.locator(`#source-${number}`)).toBeInViewport();
  });
});
