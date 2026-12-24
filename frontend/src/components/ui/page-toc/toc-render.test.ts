import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CompetitionKind } from "@/lib/labels";
import type { TocPart } from "@/lib/page-toc";
import type { KindTab } from "@/lib/season/games";
import { squadModel } from "@/lib/season/squad";
import { coach, player, seasonWith } from "@/lib/season/squad.fixtures";
import { seasonToc } from "@/lib/season/toc";
import { TocBar } from "./toc-bar";
import { TocLines } from "./toc-lines";

// The block is rendered from the season page's real list (seasonToc), never a made-up shape.
function kind(kindName: CompetitionKind, label: string, count: number): KindTab {
  return {
    kind: kindName,
    label,
    groups: [{ competitionId: 1, name: "מסגרת", count, cards: [] }],
  };
}

const squad = squadModel(
  seasonWith("football", {
    coaches: [coach({})],
    players: [player({ position: "goalkeeper" }), player({ position: "defender" })],
  }),
);
const must = (parts: TocPart[] | null): TocPart[] => {
  if (!parts) throw new Error("no list");
  return parts;
};
const parts = must(seasonToc(squad, [kind("league", "ליגה", 36), kind("cup", "גביע", 5)]));
const alone = must(seasonToc(squad, [kind("league", "ליגה", 30)]));
// Parts in the real list: the squad's id, and the games part's.
const [squadPart, gamesPart] = parts as [TocPart, TocPart];
const defender = squadPart.entries[2]?.id ?? "";

type Current = { part: string | null; entry: string | null };
const none: Current = { part: null, entry: null };
const noop = () => {};
const count = (text: string, part: string) => text.split(part).length - 1;

const lines = (list: TocPart[], current: Current = none) =>
  renderToStaticMarkup(createElement(TocLines, { parts: list, current, onJump: noop }));
const bar = (list: TocPart[], current: Current = none) =>
  renderToStaticMarkup(createElement(TocBar, { parts: list, current, onJump: noop, onTop: noop }));
const ids = (list: TocPart[]) =>
  list.flatMap((part) => [part.id, ...part.entries.map((e) => e.id)]);
// In the bar a part is a row that opens its sections, a link only when it has none.
const barLinks = (list: TocPart[]) =>
  list.flatMap((part) => (part.entries.length === 0 ? [part.id] : part.entries.map((e) => e.id)));

describe("TocLines", () => {
  it("links every part and entry once", () => {
    const out = lines(parts);
    for (const id of ids(parts)) expect(count(out, `href="#${id}"`), id).toBe(1);
  });

  it("reads a count with its noun, once, and shows no number", () => {
    const out = lines(parts);
    expect(count(out, ", 36 משחקים")).toBe(1);
    expect(count(out, ">36<")).toBe(0);
  });

  it("marks nothing from the server, and the current entry once when given", () => {
    expect(lines(parts)).not.toContain("aria-current");
    const out = lines(parts, { part: squadPart.id, entry: defender });
    expect(count(out, "aria-current")).toBe(1);
    expect(out).toMatch(new RegExp(`href="#${defender}"[^>]*aria-current="location"`));
  });

  it("a closed part is the marked place: its own line is current, not blue, and no entry is", () => {
    const out = lines(parts, { part: squadPart.id, entry: squadPart.id });
    expect(count(out, "aria-current")).toBe(1);
    expect(out).toMatch(new RegExp(`href="#${squadPart.id}"[^>]*aria-current="location"`));
    expect(out).not.toContain("data-reading");
  });

  it("a place inside a part turns that part's line blue, and only that", () => {
    const out = lines(parts, { part: squadPart.id, entry: defender });
    expect(count(out, 'data-reading="true"')).toBe(1);
    expect(out).toMatch(new RegExp(`href="#${squadPart.id}"[^>]*data-reading="true"`));
  });

  it("is no nav: the frame owns the one nav", () => {
    expect(lines(parts)).not.toContain("<nav");
  });

  it("one kind of games: the part is one line, marked when it is the place", () => {
    const [, games] = alone as [TocPart, TocPart];
    expect(games.entries).toEqual([]);
    expect(count(lines(alone), `href="#${games.id}"`)).toBe(1);
    expect(lines(alone)).not.toContain("aria-current");
    const out = lines(alone, { part: games.id, entry: games.id });
    expect(count(out, "aria-current")).toBe(1);
    expect(out).toMatch(new RegExp(`href="#${games.id}"[^>]*aria-current="location"`));
  });
});

describe("TocBar", () => {
  it("reads the contents label until a place is known, then the part and the section", () => {
    expect(bar(parts)).toContain("תוכן עניינים");
    const out = bar(parts, { part: squadPart.id, entry: defender });
    expect(out).toContain("סגל");
    expect(out).toMatch(/<b[^>]*>הגנה<\/b>/);
    expect(out).not.toContain("תוכן עניינים");
  });

  it("reads a closed part by its short name alone: the bar is the place", () => {
    const out = bar(parts, { part: squadPart.id, entry: squadPart.id });
    expect(out).toContain("סגל");
    expect(out).not.toContain(" · ");
    expect(out).not.toContain("<b");
  });

  it("reads a part with no sections alone", () => {
    const [, games] = alone as [TocPart, TocPart];
    const out = bar(alone, { part: games.id, entry: games.id });
    expect(out).not.toContain(" · ");
    expect(out).not.toContain("<b");
    expect(out).toContain(">משחקים<");
  });

  it("sends the parts open and the list closed, every link in the HTML", () => {
    const out = bar(parts);
    expect(count(out, "<details")).toBe(3);
    expect(count(out, 'open=""')).toBe(2);
    expect(count(out, 'href="#top"')).toBe(1);
    for (const id of barLinks(parts)) expect(count(out, `href="#${id}"`), id).toBe(1);
  });

  it("shows the number to the eye and the number with its noun to a reader", () => {
    const out = bar(parts);
    expect(out).toMatch(/aria-hidden="true">36</);
    expect(count(out, ", 36 משחקים")).toBe(1);
  });

  it("opens only the current part's sections when one is current", () => {
    const out = bar(parts, { part: gamesPart.id, entry: gamesPart.entries[0]?.id ?? null });
    expect(count(out, 'open=""')).toBe(1);
  });

  it("one kind of games: its row is one plain link, navy when it is the place", () => {
    const [, games] = alone as [TocPart, TocPart];
    const out = bar(alone);
    expect(count(out, "<details")).toBe(2);
    expect(count(out, `href="#${games.id}"`)).toBe(1);
    expect(out).not.toContain("aria-current");
    const marked = bar(alone, { part: games.id, entry: games.id });
    expect(marked).toMatch(new RegExp(`href="#${games.id}"[^>]*aria-current="location"`));
  });
});

describe("the progress line", () => {
  it("is the header's yellow line, by one variable the page's hook sets on it", () => {
    const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
    expect(read("../../shell/site-header.module.css")).toMatch(/--line:[^;]*var\(--page-read, 1\)/);
    expect(read("./use-page-toc.ts")).toContain('setProperty("--page-read"');
    expect(read("../../shell/header-frame.tsx")).toContain("data-read-line");
  });
});

describe("the frame's CSS", () => {
  const css = readFileSync(new URL("./page-toc.module.css", import.meta.url), "utf8");

  it("makes the last part fill a screen, so a jump can bring its heading to the top", () => {
    expect(css).toMatch(/\.wrap > :last-child\s*\{[^}]*min-block-size:\s*calc\(100lvh/);
  });

  it("gives that height up when the last part is closed: only its bar, no blank screen (T39)", () => {
    const rule = css.match(/\.wrap > :last-child:has\(\[data-closed\]\)\s*\{([^}]*)\}/);
    expect(rule?.[1]).toMatch(/min-block-size:\s*auto/);
  });

  it("does not print that height", () => {
    const print = css.slice(css.indexOf("@media print"));
    expect(print).toMatch(/\.wrap > :last-child\s*\{[^}]*min-block-size:\s*auto/);
  });
});

describe("the lines' CSS at 96rem", () => {
  const css = readFileSync(new URL("./toc-lines.module.css", import.meta.url), "utf8");
  const wide = css.slice(css.indexOf("@media (min-width: 96rem)"));

  it("lets the marked name's pill hang over the gap, so it never widens the list", () => {
    expect(wide).toMatch(
      /\.line\[aria-current="location"\] \.name\s*\{[^}]*margin-inline-end:\s*calc\(-2 \* var\(--space-3\) - 24px\)/,
    );
  });

  it("keeps a marked part's line at the part's own length, its pill over the gap too", () => {
    expect(wide).toMatch(
      /\.line-part\[aria-current="location"\]::before\s*\{[^}]*inline-size:\s*30px/,
    );
    expect(wide).toMatch(
      /\.line-part\[aria-current="location"\] \.name\s*\{[^}]*margin-inline-end:\s*calc\(-2 \* var\(--space-2\)\)/,
    );
  });
});
