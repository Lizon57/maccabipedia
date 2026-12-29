import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { keepVisit } from "@/components/ui/hooks/use-visit-state";
import { nextTab, type Tab, Tabs, tabForHash, tabsVisitKey } from "./tabs";

const tabs = [
  { key: "a", label: "מכבי", name: "מכבי", content: createElement("p", null, "תוכן א") },
  {
    key: "b",
    label: createElement("span", null, "יריבה"),
    name: "קבוצה יריבה",
    content: createElement("p", null, "תוכן ב"),
  },
];

const render = (props: Partial<Parameters<typeof Tabs>[0]> = {}) =>
  renderToStaticMarkup(createElement(Tabs, { label: "בחירת קבוצה", tabs, ...props }));

const rootClass = (html: string) => html.match(/^<div class="([^"]*)"/)?.[1] ?? "";

describe("Tabs server markup", () => {
  const out = render();
  const panels = out.match(/<div[^>]*class="[^"]*_panel_[^"]*"[^>]*>/g) ?? [];

  it("renders the first tab selected and the other panel hidden", () => {
    expect(panels).toHaveLength(2);
    expect(panels[0]).not.toContain("hidden");
    expect(panels[1]).toContain("hidden");
    expect(out).toContain('aria-selected="true"');
    expect(out.match(/aria-selected="false"/g)).toHaveLength(1);
  });

  it("opens on the tab `first` names, with the other panels hidden (T73)", () => {
    const opened = render({ first: 1 });
    const second = opened.match(/<div[^>]*class="[^"]*_panel_[^"]*"[^>]*>/g) ?? [];
    expect(second[0]).toContain("hidden");
    expect(second[1]).not.toContain("hidden");
  });

  it("shows each tab's label on its button and names its panel", () => {
    expect(out).toContain("<span>יריבה</span></button>");
    expect(panels[1]).toContain('role="tabpanel"');
    expect(panels[1]).toContain('aria-label="קבוצה יריבה"');
  });

  it("keeps every panel in the HTML, so no scripts still shows them all", () => {
    expect(out).toContain("תוכן א");
    expect(out).toContain("תוכן ב");
  });

  it("has the site's one tab look, and stays tabs unless wide says", () => {
    expect(out).toMatch(/role="tablist"/);
    expect(out).toMatch(/class="[^"]*_list_[^"]*" role="tablist"/);
    expect(out.match(/<button[^>]*class="[^"]*_tab_/g)).toHaveLength(2);
    expect(rootClass(out)).not.toContain("wide-");
    expect(rootClass(render({ wide: "columns" }))).toContain("wide-columns");
    expect(rootClass(render({ wide: "stacked" }))).toContain("wide-stacked");
  });
});

describe("arrow keys in an RTL page", () => {
  it("ArrowLeft goes to the next tab and ArrowRight to the previous", () => {
    expect(nextTab("ArrowLeft", 0, 2, true)).toBe(1);
    expect(nextTab("ArrowRight", 1, 2, true)).toBe(0);
    expect(nextTab("ArrowRight", 0, 3, true)).toBe(2);
  });

  it("is the other way round in an LTR page", () => {
    expect(nextTab("ArrowRight", 0, 2, false)).toBe(1);
    expect(nextTab("ArrowLeft", 0, 3, false)).toBe(2);
  });

  it("Home and End jump to the ends; any other key does nothing", () => {
    expect(nextTab("Home", 1, 3, true)).toBe(0);
    expect(nextTab("End", 0, 3, true)).toBe(2);
    expect(nextTab("a", 0, 3, true)).toBeNull();
  });
});

describe("tabs with ids", () => {
  const withIds = tabs.map((tab, i) => ({ ...tab, id: `games-${i}` }));

  it("uses the id as the panel's id, and the button controls it", () => {
    const out = render({ tabs: withIds });
    expect(out).toContain('id="games-0"');
    expect(out).toContain('id="games-1"');
    expect(out).toContain('aria-controls="games-1"');
  });

  it("keeps the generated ids when no tab has one", () => {
    expect(render()).not.toContain('id="games-0"');
    expect(render()).toMatch(/aria-controls="[^"]*-panel-a"/);
  });

  it("reads the tab an address names; anything else names none", () => {
    expect(tabForHash(withIds, "#games-1")).toBe(1);
    expect(tabForHash(withIds, "#games-0")).toBe(0);
    expect(tabForHash(withIds, "#other")).toBeNull();
    expect(tabForHash(withIds, "")).toBeNull();
    expect(tabForHash(withIds, "#")).toBeNull();
    expect(tabForHash(withIds, "#%E0%A4%A")).toBeNull();
  });

  it("names no tab when none has an id (the game pages)", () => {
    expect(tabForHash(tabs as { id?: string }[], "#a")).toBeNull();
  });
});

describe("the tab kept for a visit", () => {
  const withIds = tabs.map((tab, i) => ({ ...tab, id: `panel-${i}` }));
  const panelsOf = (out: string) => out.match(/<div[^>]*class="[^"]*_panel_[^"]*"[^>]*>/g) ?? [];

  it("keys a list by its ids, and keeps nothing for tabs without ids", () => {
    expect(tabsVisitKey(withIds)).toBe("tabs|panel-0,panel-1");
    expect(tabsVisitKey(tabs)).toBeNull();
    expect(tabsVisitKey([withIds[0] as Tab, tabs[1] as Tab])).toBeNull();
  });
  it("opens the kept tab instead of the first", () => {
    keepVisit(1, tabsVisitKey(withIds), 1);
    const panels = panelsOf(render({ tabs: withIds }));
    expect(panels[0]).toContain("hidden");
    expect(panels[1]).not.toContain("hidden");
  });
  it("opens the first tab of a list without ids, kept or not", () => {
    keepVisit(1, tabsVisitKey(tabs), 1);
    const panels = panelsOf(render());
    expect(panels[0]).not.toContain("hidden");
    expect(panels[1]).toContain("hidden");
  });
});
