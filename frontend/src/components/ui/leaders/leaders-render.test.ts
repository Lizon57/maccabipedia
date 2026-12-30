import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { keepVisit } from "@/components/ui/hooks/use-visit-state";
import type { Leaders } from "@/lib/api/types";
import { leadersModel } from "@/lib/leaders";
import { LeaderCard } from "./leader-card";
import { LeaderTabs } from "./leader-tabs";

// The block keeps its rows through the router's visit id; a render needs none.
vi.mock("next/navigation", () => ({ useRouter: () => ({ bfcacheId: 1 }) }));

function lines(count: number): { person_id: number; value: number }[] {
  return Array.from({ length: count }, (_, index) => ({
    person_id: index + 1,
    value: count - index,
  }));
}

const data = (rows: number, kinds = 2): Leaders => ({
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
      lists: [{ stat: "appearances", recorded: 4, ranked: true, count: rows, rows: lines(rows) }],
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
  it("renders seven rows, with the first place marked, and the button for the rest", () => {
    const out = render(data(14));
    // two panels (all, league), each a card item and 7 rows: never the 7 others
    expect(out.split("<li class=").length - 1).toBe(2 * (1 + 7));
    expect(out).toContain("הצג הכל");
    expect(out).not.toContain("הצג פחות");
    expect(out.match(/_first_/g)?.length).toBe(2);
  });

  it("has the button when the page was sent only the first rows (T44)", () => {
    const [kind] = leadersModel(data(7, 1), "football", "first-only")?.kinds ?? [];
    const card = kind?.cards[0];
    if (card === undefined) throw new Error("no card");
    const out = renderToStaticMarkup(
      createElement(LeaderCard, { card: { ...card, fullList: "/api/the-rest" } }),
    );
    expect(out).toContain("הצג הכל");
  });

  it("has no button when every row shows, and no tab list for one kind", () => {
    const out = render(data(5, 1));
    expect(out).not.toContain("הצג");
    expect(out).not.toContain('role="tablist"');
  });

  it("draws an opened short card whole, in a named box, with no button left", () => {
    // The open state is kept per visit and card id: ids of their own.
    keepVisit(1, "full-list|open|open-long-all-appearances", true);
    const long = render(data(12, 1), "open-long");
    expect(long).not.toContain('<button type="button" class="_button');
    expect(long).not.toContain("הצג");
    expect(long.split("<li class=").length - 1).toBe(1 + 12);
    expect(long).toMatch(/<section[^>]*aria-label="הופעות"/);
  });

  it("draws a long opened card's first piece, each row saying its place in the whole", () => {
    keepVisit(1, "full-list|open|open-pieces-all-appearances", true);
    const out = render(data(120, 1), "open-pieces");
    expect(out.split("<li class=").length - 1).toBe(1 + 50);
    expect(out).toContain('aria-setsize="120" aria-posinset="50"');
    expect(out).not.toContain('aria-posinset="51"');
  });

  it("links a player with a page and names the panel and tab", () => {
    const out = render(data(3));
    expect(out).toContain('href="/players/1"');
    expect(out).toContain('role="tablist"');
    expect(out).toContain(">רשמיים<");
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
