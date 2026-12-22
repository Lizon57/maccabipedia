import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { nextTab, TeamTabs } from "./team-tabs";

const tabs = [
  { key: "a", name: "מכבי", content: createElement("p", null, "תוכן א") },
  { key: "b", name: "יריבה", content: createElement("p", null, "תוכן ב") },
];

describe("TeamTabs server markup", () => {
  const out = renderToStaticMarkup(createElement(TeamTabs, { label: "בחירת קבוצה", tabs }));
  const panels = out.match(/<div[^>]*class="[^"]*_panel_[^"]*"[^>]*>/g) ?? [];

  it("renders the phone state: the first tab selected, the other panel hidden", () => {
    expect(panels).toHaveLength(2);
    expect(panels[0]).not.toContain("hidden");
    expect(panels[1]).toContain("hidden");
    expect(out).toContain('aria-selected="true"');
    expect(out.match(/aria-selected="false"/g)).toHaveLength(1);
  });

  it("keeps both panels in the HTML, so no scripts still shows both teams", () => {
    expect(out).toContain("תוכן א");
    expect(out).toContain("תוכן ב");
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

describe("the no-scripts rule", () => {
  const css = readFileSync(new URL("./team-tabs.module.css", import.meta.url), "utf8");
  const block = css.match(/@media \(scripting: none\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

  it("hides the tab list and shows the hidden panel when scripting is off", () => {
    expect(block).toMatch(/\.list\s*\{[^}]*display:\s*none/);
    expect(block).toMatch(/\.panel\[hidden\]\s*\{[^}]*display:\s*block/);
  });
});
