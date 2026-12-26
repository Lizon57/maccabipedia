import { expect, type Page, test } from "@playwright/test";
import { gamePath, paths, playerPath } from "./sample";
import { axeViolations, onScreen, open, UNBUILT_ENTRIES } from "./sound";

// A section's title opens the legend of its signs (T46): a sheet on a phone, a window under the
// title on a desktop. The browser's popover does the opening; these check what we built on it.
const SQUAD = paths.season("football", "2021-22");

const titleOf = (page: Page, id: string) => page.locator(`#${id}-heading button[popovertarget]`);
const legendOf = (page: Page, id: string) => page.locator(`#${id}-heading-legend`);
/** The drawn box: the popover round it is only a frame. */
const windowOf = (page: Page, id: string) => legendOf(page, id).locator("> div");

test("on a phone: a tap on the title opens the sheet, a tap above it closes it and does nothing else @smoke", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 390);
  try {
    await open(page, SQUAD);
    const title = titleOf(page, "squad");
    const legend = legendOf(page, "squad");
    await expect(legend).toBeHidden();
    await title.tap();
    await expect(legend).toBeVisible();
    await expect(page.getByRole("dialog", { name: "מקרא: סגל וצוות מקצועי" })).toBeVisible();
    // The sheet stands on the window's bottom edge, as wide as the window, and is not all of it.
    const sheet = legend.locator("> div");
    await expect
      .poll(() =>
        sheet.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return [box.left, box.right, Math.round(box.bottom)];
        }),
      )
      .toEqual([0, 390, 844]);
    expect((await sheet.boundingBox())?.y).toBeGreaterThan(300);
    expect(await axeViolations(page)).toEqual([]);

    const url = page.url();
    await page.touchscreen.tap(200, 300);
    await expect(legend).toBeHidden();
    expect(page.url()).toBe(url);
    // The title only opens the legend: the section did not fold.
    await expect(page.locator("section[data-closed]")).toHaveCount(0);

    await title.tap();
    await page.getByRole("button", { name: "סגירת המקרא" }).tap();
    await expect(legend).toBeHidden();
  } finally {
    await close();
  }
});

for (const width of [768, 1280]) {
  test(`at ${width}: the window opens under its title, starts where it starts, whole in the window`, async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, width);
    try {
      await open(page, SQUAD);
      const title = titleOf(page, "squad");
      const legend = legendOf(page, "squad");
      await title.evaluate((element) => element.scrollIntoView({ block: "center" }));
      await title.click();
      await expect(legend).toBeVisible();
      const from = await title.boundingBox();
      const box = await windowOf(page, "squad").boundingBox();
      if (from === null || box === null) throw new Error("no box");
      expect(box.y).toBeGreaterThanOrEqual(from.y + from.height);
      expect(box.y - (from.y + from.height)).toBeLessThan(20);
      expect(Math.abs(box.x + box.width - (from.x + from.width))).toBeLessThanOrEqual(1);
      expect(box.x).toBeGreaterThanOrEqual(0);
      // The page scrolled to centre the title, so the header is slim and axe reads the unbuilt entries.
      expect(await axeViolations(page, UNBUILT_ENTRIES)).toEqual([]);

      // A second press, a press elsewhere, and Escape (the focus is back on the title) close it.
      await title.click();
      await expect(legend).toBeHidden();
      await title.click();
      await page.mouse.click(5, 500);
      await expect(legend).toBeHidden();
      await title.focus();
      await page.keyboard.press("Enter");
      await expect(legend).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(legend).toBeHidden();
      await expect(title).toBeFocused();
    } finally {
      await close();
    }
  });
}

for (const width of [768, 1280]) {
  test(`at ${width}: an open window scrolls with its title and passes under the header`, async ({
    browser,
  }) => {
    const { page, close } = await onScreen(browser, width);
    try {
      await open(page, SQUAD);
      const title = titleOf(page, "squad");
      await title.evaluate((element) => element.scrollIntoView({ block: "center" }));
      await title.click();
      await expect(legendOf(page, "squad")).toBeVisible();
      const box = await windowOf(page, "squad").boundingBox();
      if (box === null) throw new Error("no box");
      // Half of the window goes above the lower edge of what stays over the page.
      const edge = await page.evaluate(() => {
        const bar = document.querySelector("nav[data-stuck='true'] details > summary");
        const over = bar?.checkVisibility() ? bar : document.querySelector("header");
        return over?.getBoundingClientRect().bottom ?? Number.NaN;
      });
      await page.evaluate((by) => window.scrollBy(0, by), box.y + box.height / 2 - edge);
      await expect
        .poll(async () => {
          const now = await windowOf(page, "squad").boundingBox();
          return now === null ? Number.NaN : Math.abs(now.y + now.height / 2 - edge);
        })
        .toBeLessThanOrEqual(2);
      // What is seen at a point of the window: the header (or the contents bar) above the edge.
      const seen = (y: number) =>
        page.evaluate(
          ([x, at]) => {
            const element = document.elementFromPoint(x as number, at as number);
            return element?.closest("[popover]") ? "legend" : "page";
          },
          [box.x + box.width / 2, y],
        );
      expect(await seen(edge - 6)).toBe("page");
      expect(await seen(edge + 6)).toBe("legend");
    } finally {
      await close();
    }
  });
}

test("a title at the foot of the window opens its legend above it", async ({ browser }) => {
  const { page, close } = await onScreen(browser, 1280);
  try {
    await open(page, SQUAD);
    const title = titleOf(page, "squad");
    await title.evaluate((element) => {
      const { bottom } = element.getBoundingClientRect();
      const room = window.innerHeight - 20 - bottom;
      // Pushed down to the foot when it is above it, scrolled up to it when it is below.
      if (room > 0) document.body.style.paddingBlockStart = `${room}px`;
      else window.scrollBy(0, -room);
    });
    await title.click();
    const from = await title.boundingBox();
    const box = await windowOf(page, "squad").boundingBox();
    if (from === null || box === null) throw new Error("no box");
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(from.y);
  } finally {
    await close();
  }
});

test("the rest of a folding bar still folds, and its button is named by the title and the count", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 1280);
  try {
    await open(page, SQUAD);
    const fold = page.getByRole("button", { name: /^סגל וצוות מקצועי/, expanded: true });
    const title = titleOf(page, "squad");
    await title.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const from = await title.boundingBox();
    if (from === null) throw new Error("no box");
    // Just past the end of the title, where only the bar is.
    await page.mouse.click(from.x - 30, from.y + from.height / 2);
    await expect(page.locator("section[data-closed]")).toHaveCount(1);
    await expect(legendOf(page, "squad")).toBeHidden();
    await expect(fold).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^סגל וצוות מקצועי .*שחק/, expanded: false }),
    ).toHaveCount(1);
  } finally {
    await close();
  }
});

test("each page's sections open the legends of what they show", async ({ page }) => {
  await open(page, await gamePath("football", 8254));
  await page.getByRole("button", { name: "מהלך המשחק" }).click();
  const flow = page.getByRole("dialog", { name: "מקרא: מהלך המשחק" });
  await expect(flow).toContainText("כרטיס צהוב");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "הרכבים" }).click();
  await expect(page.getByRole("dialog", { name: "מקרא: הרכבים" })).toContainText("נכנס מהספסל");
  await expect(flow).toBeHidden();

  // A section with nothing to explain has a plain title.
  await open(page, await gamePath("basketball", 55558));
  await expect(page.locator("#flow-title")).toBeVisible();
  await expect(page.locator("#flow-title button")).toHaveCount(0);

  await open(page, await playerPath("football", 8254, "חלוץ"));
  await titleOf(page, "career").click();
  await expect(legendOf(page, "career").getByText("מתאזרח")).toBeVisible();
});

test.describe("with scripts off", () => {
  test.use({ javaScriptEnabled: false });
  test("a legend opens all the same", async ({ page }) => {
    await page.goto(SQUAD);
    await titleOf(page, "squad").click();
    await expect(legendOf(page, "squad")).toBeVisible();
  });
});

test("on paper the legend's lines are a plain row under the title, on A4 and wider", async ({
  page,
}) => {
  await open(page, SQUAD);
  await expect(legendOf(page, "squad")).toBeHidden();
  await page.emulateMedia({ media: "print" });
  // A portrait A4 page is narrower than 48rem, so it starts from the phone's sheet.
  for (const width of [700, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const legend = legendOf(page, "squad");
    await expect(legend.getByText("מתאזרח")).toBeVisible();
    const looks = await legend.evaluate((panel) =>
      [panel, panel.querySelector(":scope > div") as Element].map((element) => {
        const style = getComputedStyle(element);
        return [style.position, style.backgroundColor, style.boxShadow, style.borderRadius];
      }),
    );
    const plain = ["static", "rgba(0, 0, 0, 0)", "none"];
    expect(looks[0]?.slice(0, 3), String(width)).toEqual(plain);
    expect(looks[1], String(width)).toEqual([...plain, "0px"]);
  }
});

test("on the closed bar the count never meets the sign, with large text on a narrow phone", async ({
  browser,
}) => {
  const { page, close } = await onScreen(browser, 320);
  try {
    await open(page, SQUAD);
    await page.addStyleTag({ content: "html { font-size: 32px !important; }" });
    const fold = page.locator('section[aria-labelledby="squad-heading"] [data-fold]');
    await fold.evaluate((button) => (button as HTMLElement).click());
    await expect(fold).toHaveAttribute("aria-expanded", "false");
    const gap = await fold.evaluate((button) => {
      const count = button.querySelector("span span")?.getBoundingClientRect();
      const sign = button.querySelector("svg")?.getBoundingClientRect();
      return count && sign ? count.left - sign.right : Number.NaN;
    });
    expect(gap).toBeGreaterThanOrEqual(0);
  } finally {
    await close();
  }
});
