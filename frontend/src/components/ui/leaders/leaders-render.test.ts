import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Leaders } from "@/lib/api/types";
import { leadersModel } from "@/lib/leaders";
import { keepVisit } from "../use-visit-state";
import { LeaderTabs } from "./leader-tabs";

// The block keeps its rows through the router's visit id; a render needs none.
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: 1 }) }));

function lines(count: number): { person_id: number; value: number }[] {
  return Array.from({ length: count }, (_, index) => ({
    person_id: index + 1,
    value: count - index,
  }));
}

// `count`: how many players the list has in all, when it sends only its first rows (the opponent page).
const data = (rows: number, kinds = 2, count = rows): Leaders => ({
  people: Array.from({ length: rows }, (_, index) => ({
    id: index + 1,
    name: `שחקן ${index + 1}`,
    placeholder: false,
    has_page: true,
  })),
  kinds: [
    {
      kind: "all",
      games: 4,
      lists: [{ stat: "appearances", recorded: 4, ranked: true, count, rows: lines(rows) }],
    },
    ...(kinds > 1
      ? [
          {
            kind: "league" as const,
            games: 3,
            lists: [
              {
                stat: "appearances" as const,
                recorded: 3,
                ranked: true,
                count: rows,
                rows: lines(rows),
              },
            ],
          },
        ]
      : []),
  ],
});

function render(leaders: Leaders, prefix = "leaders"): string {
  const model = leadersModel(leaders, "football", prefix);
  if (model === null) throw new Error("no model");
  return renderToStaticMarkup(createElement(LeaderTabs, { model }));
}

describe("LeaderTabs", () => {
  it("renders only the rows that show, with the first place marked, and a button for the rest", () => {
    const out = render(data(14));
    // two panels (all, league), each a card item and 10 rows: never the 4 hidden ones
    expect(out.split("<li class=").length - 1).toBe(2 * (1 + 10));
    expect(out).toContain("עוד 4 שחקנים");
    expect(out).not.toContain("פחות");
    expect(out.match(/_first_/g)?.length).toBe(2);
  });

  it("has no button when every row shows, and no tab list for one kind", () => {
    const out = render(data(6, 1));
    expect(out).not.toContain("עוד");
    expect(out).not.toContain('role="tablist"');
  });

  it("says how many of the list's players show when all its rows are open, and not before", () => {
    // 30 rows of 492 players. The rows opened are kept per visit and card id: an id of its own,
    // because the kept rows are shared by every test of the file.
    const leaders = data(30, 1, 492);
    expect(render(leaders, "foot-closed")).not.toContain("הראשונים מתוך");
    keepVisit(1, "leaders-rows|foot-open-all-appearances", 30);
    const open = render(leaders, "foot-open");
    expect(open).toContain("30 הראשונים מתוך 492");
    expect(open).not.toContain("עוד");
    expect(open).toContain("פחות");
  });

  it("links a player with a page and names the panel and tab", () => {
    const out = render(data(3));
    expect(out).toContain('href="/players/1"');
    expect(out).toContain('role="tablist"');
    expect(out).toContain("כל הרשמיים");
    expect(out).toContain('id="leaders-league"');
  });

  it("opens on the tab `first` names, with its panel shown (T73)", () => {
    const thin = { stat: "goals" as const, recorded: 1, ranked: false, count: 0, rows: [] };
    const leaders = data(3);
    const [all, league] = leaders.kinds;
    if (all === undefined || league === undefined) throw new Error("two kinds");
    const out = render({ ...leaders, kinds: [{ ...all, lists: [thin] }, league] });
    const tabs = out.match(/<button[^>]*role="tab"[^>]*>/g) ?? [];
    expect(tabs[0]).toContain('aria-selected="false"');
    expect(tabs[1]).toContain('aria-selected="true"');
    const panels = out.match(/<div[^>]*role="tabpanel"[^>]*>/g) ?? [];
    expect(panels[0]).toContain("hidden");
    expect(panels[1]).not.toContain("hidden");
  });

  it("is one sentence, no tabs and no notes, when no tab has a list (T73)", () => {
    const thin = { stat: "goals" as const, recorded: 1, ranked: false, count: 0, rows: [] };
    const leaders = data(3);
    const [all, league] = leaders.kinds;
    if (all === undefined || league === undefined) throw new Error("two kinds");
    const out = render({
      ...leaders,
      kinds: [
        { ...all, lists: [thin] },
        { ...league, lists: [thin] },
      ],
    });
    expect(out).toContain("אין מספיק נתונים כדי לדרג שיאנים בעונה זו.");
    expect(out).not.toContain('role="tablist"');
    expect(out).not.toContain("אין מספיק נתונים לדירוג");
  });
});
