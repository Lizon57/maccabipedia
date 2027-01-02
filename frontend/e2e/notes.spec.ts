// Footnotes (T103) on the sample: a number in the page, its note told beside the page while the
// number is on the screen (the margin of a wide window, a toast elsewhere), and the list at the end.
import { expect, type Page, test } from "@playwright/test";
import { SAMPLE, songPath } from "./sample";
import { axeViolations, onScreen, open, settled, UNBUILT_ENTRIES } from "./sound";

const SEASON = SAMPLE.double;
const LIST = 'section[aria-labelledby="notes-heading"]';
const mark = (page: Page, number: number) => page.locator(`#note-ref-${number}`);
const bubble = (page: Page) => page.getByRole("button", { name: /^הער(ה|ות) .* במסך:/ });
const panel = (page: Page) => page.getByRole("dialog", { name: "הערות במסך" });
/** The notes in the margin: hidden from assistive technology, so found by their element. */
const margin = (page: Page) => page.locator("main ul[aria-hidden='true'] > li");

/** Waits until the notes of the margin, which slide in, stand in their places. */
const arrived = async (page: Page) => {
  await margin(page).first().waitFor();
  await margin(page).evaluateAll((all) =>
    Promise.all(
      all.flatMap((note) => note.getAnimations({ subtree: true }).map((one) => one.finished)),
    ).then(() => undefined),
  );
};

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
      // The words come and go outside the button: its box stays, so nothing shifts (T125).
      await expect(bubble(page)).toHaveAccessibleName(/במסך: ./);
      const withWords = await bubble(page).boundingBox();
      // axe over the open words too: only the toast, as they stay 3.5 s (T125).
      const toast = 'button[aria-haspopup="dialog"][aria-expanded]';
      expect(await axeViolations(page, [], toast)).toEqual([]);
      await expect(bubble(page)).toHaveAccessibleName(/במסך: ./); // they were still out
      await expect(bubble(page)).toHaveAccessibleName(/במסך:$/);
      expect(await bubble(page).boundingBox()).toEqual(withWords);
      expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);
      const words = await page.locator(`${LIST} li`).first().locator("> span").innerText();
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
  ["a game page, at the top of the margin", () => SAMPLE.fullGame()],
  ["a player page, at the top of the margin", () => SAMPLE.striker()],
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
      const sentence = await page.locator(`${LIST} li`).first().locator("> span").innerText();
      await expect(note.getByText(sentence)).toBeVisible();
      await note.hover();
      await expect(note.getByText(sentence)).toBeVisible();
      const whole = await note.boundingBox();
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
    const words = page.locator(`${LIST} li`).first().locator("> span");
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

test("in a narrow margin the note opens round its number: down, clear of the header, or up at the window's end", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 1280);
  try {
    const note = margin(page).filter({ hasText: /^1/ });
    const number = note.locator("> span").first();
    const text = note.locator("> span").last();
    await open(page, await SAMPLE.fullGame());
    await show(page, 1);
    await arrived(page);
    const before = await number.boundingBox();
    await note.hover();
    await expect(text).toBeVisible();
    expect(await number.boundingBox()).toEqual(before);
    const header = await page.evaluate(
      () =>
        Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart) - 24,
    );
    expect((await note.boundingBox())?.y ?? 0).toBeGreaterThanOrEqual(header);

    // Under the contents of a season page the whole note stays in the window, down to one that the
    // contents' lines nearly fill by themselves (12 lines here)
    for (const height of [900, 500, 450]) {
      await page.setViewportSize({ width: 1280, height });
      await open(page, SEASON);
      await show(page, 1);
      await arrived(page);
      await note.hover();
      await expect(text).toBeVisible();
      const box = await note.boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0), `at ${height}`).toBeLessThanOrEqual(height);
      await page.mouse.move(600, 100);
    }
  } finally {
    await close();
  }
});

test("a note is whole where the window has room, else cut to two lines or more, and whole under the mouse", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 1536);
  try {
    // A window that shows several notes at once.
    await page.setViewportSize({ width: 1536, height: 1600 });
    await open(page, SEASON);
    await show(page, 3);
    await expect.poll(() => margin(page).count()).toBeGreaterThan(2);
    await arrived(page);
    const read = () =>
      margin(page).evaluateAll((all) =>
        all.map((note) => {
          const { top, bottom } = note.getBoundingClientRect();
          const text = note.lastElementChild as HTMLElement;
          const lines = text.clientHeight / Number.parseFloat(getComputedStyle(text).lineHeight);
          return {
            box: { top, bottom },
            lines: Math.round(lines),
            cut: text.scrollHeight > text.clientHeight + 1,
          };
        }),
      );
    const whole = await read();
    expect(whole.filter((note) => note.cut)).toEqual([]);
    expect(whole.some((note) => note.lines > 2)).toBe(true);
    await margin(page).first().hover();
    expect(await read()).toEqual(whole);
    await page.mouse.move(600, 300);

    // Less room than they need: the list pushed down to 60px short of it.
    const missing = 60;
    const start = whole[0]?.box.top ?? 0;
    const height = (whole.at(-1)?.box.bottom ?? 0) - start;
    await page.addStyleTag({
      content: `main ul[aria-hidden="true"] { padding-block-start: ${1600 - 8 - start - height + missing}px !important; }`,
    });
    await page.setViewportSize({ width: 1537, height: 1600 });
    await expect.poll(async () => (await read()).some((note) => note.cut)).toBe(true);
    const before = await read();
    const edge = ((await margin(page).first().boundingBox())?.x ?? 0) + 40;
    for (const note of before) if (note.cut) expect(note.lines).toBeGreaterThanOrEqual(2);
    expect(before.at(-1)?.box.bottom).toBeLessThanOrEqual(1600);
    for (const [index, was] of before.entries()) {
      const y = (was.box.top + was.box.bottom) / 2;
      await page.mouse.move(edge, y);
      const now = await read();
      expect(now[index]?.cut).toBe(false);
      if (!was.cut) expect(now).toEqual(before);
      // It stays under the mouse, and in the window with all the others.
      expect(now[index]?.box.top).toBeLessThan(y);
      expect(now[index]?.box.bottom).toBeGreaterThan(y);
      expect(now.at(-1)?.box.bottom).toBeLessThanOrEqual(1600);
      await page.mouse.move(600, 300);
      expect(await read()).toEqual(before);
    }
  } finally {
    await close();
  }
});

test("a note that scrolls away from under the mouse does not come back open", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 1600);
  try {
    await open(page, SEASON);
    await show(page, 1);
    await arrived(page);
    const first = margin(page).filter({ hasText: /^1/ });
    await first.hover();
    await expect(first).toHaveAttribute("data-open", "true");
    await page.evaluate(() => window.scrollTo({ top: 1e6, behavior: "instant" }));
    await expect(first).toHaveCount(0);
    await page.mouse.move(700, 300);
    await show(page, 1);
    await expect(first).toBeVisible();
    await expect(first).not.toHaveAttribute("data-open");
  } finally {
    await close();
  }
});

test("the contents' lines and the notes under them start at one edge", async ({ browser }) => {
  for (const width of [1536, 1920]) {
    const { page, close } = await onScreen(browser, width);
    try {
      await open(page, SEASON);
      await show(page, 1);
      await arrived(page);
      const lines = page.getByRole("navigation", { name: "תוכן עניינים" }).locator("ol").first();
      const list = await lines.boundingBox();
      const note = await margin(page).first().boundingBox();
      if (list === null || note === null) throw new Error("not drawn");
      expect(list.x + list.width, `at ${width}`).toBeCloseTo(note.x + note.width, 0);
    } finally {
      await close();
    }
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

test("Enter on a number opens the list of notes, though closed", async ({ page }) => {
  await open(page, SEASON);
  const list = page.locator('section[aria-labelledby="notes-heading"]');
  await list.locator("[data-fold]").click();
  await expect(page.locator("#note-1")).toBeHidden();
  await mark(page, 1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#note-1")).toBeFocused();
  await expect(page.locator("#note-1")).toBeInViewport();
});

test("the list has every number of the page, once each and in reading order", async ({ page }) => {
  await open(page, SEASON);
  const numbers = await page.locator('[id^="note-ref-"]').allInnerTexts();
  expect(numbers.length).toBeGreaterThan(1);
  expect(numbers).toEqual(numbers.map((_, index) => String(index + 1)));
  await expect(page.locator(`${LIST} li`)).toHaveCount(numbers.length);
});

test("with a mouse the list stands in two columns, its notes close; on a phone one, close too", async ({
  browser,
}) => {
  const boxes = (page: Page) =>
    page.locator(`${LIST} li`).evaluateAll((all) =>
      all.map((note) => {
        const { left, top, bottom } = note.getBoundingClientRect();
        return { left, top, bottom };
      }),
    );
  for (const width of [1280, 390]) {
    const { page, close } = await onScreen(browser, width);
    try {
      await open(page, SEASON);
      const columns = new Set((await boxes(page)).map(({ left }) => Math.round(left)));
      expect(columns.size, `at ${width}`).toBe(width === 390 ? 1 : 2);
      // No more between two notes than half a line, though a phone's number takes a 24px press.
      const rows = await boxes(page);
      const [one, two] = rows;
      if (one === undefined || two === undefined) throw new Error("two notes");
      expect(two.top - one.bottom, `at ${width}`).toBeLessThanOrEqual(10);
      const gaps = await page.locator(`${LIST} li a`).evaluateAll((all) =>
        all.map((link) => {
          const own = link.getBoundingClientRect();
          const press = getComputedStyle(link, "::before");
          return own.height - Number.parseFloat(press.top) - Number.parseFloat(press.bottom);
        }),
      );
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(24);
    } finally {
      await close();
    }
  }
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

/** Every place on the page where a note's number shows: what holds it, and whether it blinks now. */
const places = (page: Page, number: number) =>
  page.locator(`[data-note="${number}"]:visible`).evaluateAll((all) =>
    all.map((place) => ({
      in: place.closest("[role=dialog]")
        ? "panel"
        : place.closest('ul[aria-hidden="true"]')
          ? "margin"
          : place.closest('section[aria-labelledby="notes-heading"]')
            ? "list"
            : "text",
      blinks: place.getAnimations({ subtree: true }).some((one) => one.id === "note-blink"),
    })),
  );
/** When the blinks of a note's number began, in whole milliseconds: one time when they all go together. */
const blinkStarts = async (page: Page, number: number) =>
  new Set(
    await page.locator(`[data-note="${number}"]`).evaluateAll((all) =>
      all.flatMap((place) =>
        place
          .getAnimations({ subtree: true })
          .filter((one) => one.id === "note-blink")
          .map((one) => Math.round(Number(one.startTime))),
      ),
    ),
  );
const all = (...where: string[]) => where.map((one) => ({ in: one, blinks: true }));

test.describe("a pressed number blinks everywhere it stands (T115)", () => {
  test("in the text, the margin and the list, once more on a second press, and only that number", async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, 1536);
    try {
      await open(page, SEASON);
      await show(page, 1);
      await arrived(page);
      expect((await places(page, 1)).filter(({ blinks }) => blinks)).toEqual([]);
      const sorted = async () => (await places(page, 1)).sort((a, b) => a.in.localeCompare(b.in));
      for (const press of [mark(page, 1), margin(page).first().locator("[data-note]")]) {
        await press.click();
        await expect.poll(sorted).toEqual(all("list", "margin", "text"));
        // The ground is really the site's yellow, at the start of a beat.
        const ground = await mark(page, 1).evaluate((el) => {
          for (const one of el.getAnimations()) one.currentTime = 0;
          return getComputedStyle(el).backgroundColor;
        });
        expect(ground).toBe("rgb(255, 221, 0)");
        expect((await places(page, 2)).filter(({ blinks }) => blinks)).toEqual([]);
        // It ends by itself.
        await expect.poll(() => places(page, 1)).not.toContainEqual(all("text")[0]);
      }
    } finally {
      await close();
    }
  });

  test("on a phone, in the panel that the same press opens", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await open(page, SEASON);
      await show(page, 1);
      await expect(bubble(page)).toBeVisible();
      await mark(page, 1).tap();
      await expect.poll(() => places(page, 1)).toEqual(all("text", "list", "panel"));
    } finally {
      await close();
    }
  });

  test("still blinks when Enter has gone to the list, and the list's number back", async ({
    page,
  }) => {
    await open(page, SEASON);
    await mark(page, 1).focus();
    await page.keyboard.press("Enter");
    await settled(page);
    await expect(page.locator("#note-1")).toBeInViewport();
    expect(await places(page, 1)).toContainEqual({ in: "list", blinks: true });
    await expect.poll(() => places(page, 1)).not.toContainEqual(all("list")[0]);
    await page.locator("#note-1 [data-note]").click();
    await settled(page);
    await expect(mark(page, 1)).toBeInViewport();
    expect(await places(page, 1)).toContainEqual({ in: "text", blinks: true });
  });

  test("beside the page too, in step, when the list's number has led back", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 1536);
    try {
      await open(page, SEASON);
      await page.locator("#note-1 [data-note]").click();
      // The margin tells the note only once the scroll has settled, after the press.
      await expect.poll(() => places(page, 1)).toContainEqual(all("margin")[0]);
      expect((await blinkStarts(page, 1)).size).toBe(1);
    } finally {
      await close();
    }
  });

  test("from the start on a press while it blinks", async ({ page }) => {
    await open(page, SEASON);
    await show(page, 1);
    await mark(page, 1).click();
    const [first] = await blinkStarts(page, 1);
    // Into the first beat, so that a start of its own is a later one.
    await expect
      .poll(() => mark(page, 1).evaluate((el) => Number(el.getAnimations()[0]?.currentTime)))
      .toBeGreaterThan(100);
    await mark(page, 1).click();
    const again = await blinkStarts(page, 1);
    expect(again.size).toBe(1);
    expect([...again][0]).toBeGreaterThan(first ?? Number.POSITIVE_INFINITY);
  });

  test("with reduced motion the yellow stands still, and goes", async ({ browser }) => {
    const { page, close } = await onScreen(browser, 390);
    try {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, SEASON);
      await show(page, 1);
      await mark(page, 1).tap();
      const grounds = () =>
        mark(page, 1).evaluate((el) =>
          [0, 400, 740, 1500].map((at) => {
            for (const one of el.getAnimations()) one.currentTime = at;
            return getComputedStyle(el).backgroundColor;
          }),
        );
      await expect.poll(() => places(page, 1)).toContainEqual(all("text")[0]);
      expect(new Set(await grounds())).toEqual(new Set(["rgb(255, 221, 0)"]));
      await expect.poll(() => places(page, 1)).not.toContainEqual(all("text")[0]);
    } finally {
      await close();
    }
  });
});

test("a song's source blinks in the text and in the list", async ({ page }) => {
  await open(page, await songPath(SAMPLE.fullSongId));
  const source = page.locator('a[id^="note-ref-"]').last();
  const number = Number(await source.getAttribute("data-note"));
  await source.click();
  const seen = async () => (await places(page, number)).map((one) => one.blinks && one.in);
  await expect.poll(seen).toEqual(expect.arrayContaining(["text", "list"]));
});
