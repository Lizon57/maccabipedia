import { expect, type Page, test } from "@playwright/test";
import { songPage, songPath } from "./sample";
import { axeViolations, open } from "./sound";

// The sample's songs (wiki pages 900001 to 900006, invented words): see `backend/tests/sample.py`.
const FULL = 900001; // chords, tabs, notes, sources, extras, a YouTube video
const FACEBOOK = 900002;
const WORDS_ONLY = 900004; // basketball, no chords, one very long line
const SOUNDCLOUD = 900005; // a title song

const SWITCH = "אקורדים וטאבים";

/** The chord marks of the words, in the page. */
const chords = (page: Page) =>
  page.locator("#words-heading").locator("xpath=../..").locator("b[dir=ltr]");

test.describe("the chords and tabs switch", () => {
  test("hides them at first, shows them when pressed, and says its state", async ({ page }) => {
    await open(page, await songPath(FULL));
    const toggle = page.getByRole("switch", { name: SWITCH });
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(chords(page).first()).toBeHidden();
    await expect(page.getByRole("heading", { name: "טאבים לגיטרה" })).toBeHidden();

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(chords(page).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "טאבים לגיטרה" })).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(chords(page).first()).toBeHidden();
  });

  test("works from the keyboard", async ({ page }) => {
    await open(page, await songPath(FULL));
    const toggle = page.getByRole("switch", { name: SWITCH });
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  test("is 44px tall, and a chord wraps with its word at 320", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page, await songPath(FULL));
    const toggle = page.getByRole("switch", { name: SWITCH });
    expect((await toggle.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await toggle.click();
    const root = page.locator("html");
    expect(await root.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });

  test("is absent on a song without chords", async ({ page }) => {
    await open(page, await songPath(WORDS_ONLY));
    await expect(page.getByRole("switch")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "טאבים לגיטרה" })).toHaveCount(0);
  });
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });
  test("a tap turns the chords on", async ({ page }) => {
    await open(page, await songPath(FULL));
    const toggle = page.getByRole("switch", { name: SWITCH });
    await toggle.tap();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(chords(page).first()).toBeVisible();
  });
});

test.describe("a tab line", () => {
  test("scrolls inside its own box, never the page", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page, await songPath(FULL));
    await page.getByRole("switch", { name: SWITCH }).click();
    const root = page.locator("html");
    expect(await root.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const region = page.getByRole("region", { name: "שורות טאבים" });
    await expect(region).toHaveCount(1);
    await expect(region).toBeVisible();
    expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });
});

test.describe("notes", () => {
  test("the lines' notes and the sources are the page's footnotes, with their links", async ({
    page,
  }) => {
    const song = await songPage(FULL);
    const source = song.line_notes.length + 1;
    const link = song.sources[0]?.find((run) => run.url !== null);
    expect(link, "the sample's first song has a source with a link").toBeDefined();
    await page.setViewportSize({ width: 1600, height: 900 });
    await open(page, await songPath(FULL));

    const notes = page.locator('section[aria-labelledby="notes-heading"] li');
    await expect(notes).toHaveCount(song.line_notes.length + song.sources.length);
    // A note on words the song does not have stands in the list with no way back.
    const placed = new Set(song.stanzas.flat().flatMap((line) => line.notes));
    const lost = song.line_notes.find((note) => !placed.has(note.number));
    expect(lost, "the sample's first song has a note with no line").toBeDefined();
    await expect(page.locator(`#note-${lost?.number} a[href^="#note-ref-"]`)).toHaveCount(0);

    // The source is told in the margin beside its number, and its link works there with a mouse.
    await page.locator(`#note-ref-${source}`).scrollIntoViewIfNeeded();
    const told = page.locator("main ul[aria-hidden='true'] > li", { hasText: link?.text ?? "" });
    await expect(told.locator("a")).toHaveAttribute("href", link?.url ?? "");
    await expect(told.locator("a")).toHaveAttribute("tabindex", "-1");
    expect(await axeViolations(page)).toEqual([]);

    await page.locator(`#note-${source} a[href="#note-ref-${source}"]`).click();
    await expect(page.locator(`#note-ref-${source}`)).toBeFocused();
    await expect(page.locator(`#note-ref-${source}`)).toBeInViewport();
  });
});

test.describe("the performances", () => {
  test("load nothing of YouTube until a press, then play inside the page with focus on the player", async ({
    page,
  }) => {
    const asked: string[] = [];
    // YouTube answers only when the test says so: the player is there before its page is.
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await page.route(/youtube(-nocookie)?\.com|ytimg\.com|google/, async (route) => {
      asked.push(route.request().url());
      await held;
      await route.fulfill({ contentType: "text/html", body: "<title>player</title>" });
    });
    await open(page, await songPath(FULL));
    expect(asked).toEqual([]);
    await expect(page.locator("iframe")).toHaveCount(0);

    const video = page.locator("#videos-heading").locator("xpath=..").getByRole("link").first();
    await expect(video).toHaveAttribute("target", "_blank");
    const loaded = page.waitForEvent("requestfinished", (request) =>
      request.url().includes("youtube-nocookie.com/embed/"),
    );
    await video.click();
    const player = page.locator("iframe");
    await expect(player).toHaveCount(1);
    await expect(player).toHaveAttribute(
      "src",
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}/,
    );
    await expect(player).toHaveAttribute("title", /.+/);
    await expect(player).toBeFocused();
    // The focus is lost as the frame loads (nothing else takes it): the player takes it again.
    await player.evaluate((frame) => frame.blur());
    answer();
    await loaded;
    await expect(player).toBeFocused();
    expect(page.url()).not.toContain("youtube");
  });

  test("a Facebook video is a card naming the site, which opens there", async ({ page }) => {
    await open(page, await songPath(FACEBOOK));
    const card = page.getByRole("link", { name: /פייסבוק/ });
    await expect(card).toHaveAttribute("target", "_blank");
    await expect(card).toHaveAttribute("rel", /noopener/);
    await expect(page.locator("iframe")).toHaveCount(0);
  });

  test("a SoundCloud link is a card naming the site", async ({ page }) => {
    await open(page, await songPath(SOUNDCLOUD));
    await expect(page.getByRole("link", { name: /SoundCloud/ })).toHaveAttribute(
      "target",
      "_blank",
    );
  });
});

test.describe("a song with words only", () => {
  test("has no empty bar and no sideways scroll, though its one line is very long", async ({
    page,
  }) => {
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, await songPath(WORDS_ONLY));
      const root = page.locator("html");
      expect(await root.evaluate((el) => el.scrollWidth <= el.clientWidth), `at ${width}`).toBe(
        true,
      );
    }
    for (const bar of await page.locator("main h2").all()) {
      const section = bar.locator("xpath=ancestor::section[1]");
      expect((await section.innerText()).trim().length, await bar.innerText()).toBeGreaterThan(
        (await bar.innerText()).trim().length,
      );
    }
  });
});

test.describe("the address", () => {
  test("an unknown song, and a malformed one, are 404", async ({ page }) => {
    for (const path of ["/songs/99999999", "/songs/abc", "/songs/0"]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
    }
  });
});

test.describe("the page's own facts", () => {
  test("names the song as the h1, marks the fans section and shares a title", async ({ page }) => {
    const song = await songPage(FULL);
    await open(page, await songPath(FULL));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      song.name.replace(/\s*\(.*\)$/, ""),
    );
    await expect(page).toHaveTitle(/^שיר: /);
    await expect(page.locator("#site-nav [aria-current]")).toContainText("אוהדים ותרבות");
  });
});

test.describe("the bars", () => {
  test("the words' bar with the switch is as tall as the others, though the switch is 44px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, await songPath(FULL));
    const heights = await page
      .locator("#words-heading, #videos-heading, #about-heading")
      .evaluateAll((titles) =>
        titles.map((title) => {
          const bar =
            title.parentElement?.classList.length === 1 && title.parentElement.tagName === "DIV"
              ? title.parentElement
              : title;
          return Math.round(bar.getBoundingClientRect().height);
        }),
      );
    expect(heights).toHaveLength(3);
    expect(new Set(heights).size).toBe(1);
  });
});
