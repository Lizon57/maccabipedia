import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Leaders } from "@/lib/api/types";
import { leadersModel } from "@/lib/leaders";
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
      lists: [{ stat: "appearances", recorded: 4, count: rows, rows: lines(rows) }],
    },
    ...(kinds > 1
      ? [
          {
            kind: "league" as const,
            games: 3,
            lists: [{ stat: "appearances" as const, recorded: 3, count: rows, rows: lines(rows) }],
          },
        ]
      : []),
  ],
});

function render(leaders: Leaders): string {
  const model = leadersModel(leaders, "football", "leaders");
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

  it("links a player with a page and names the panel and tab", () => {
    const out = render(data(3));
    expect(out).toContain('href="/players/1"');
    expect(out).toContain('role="tablist"');
    expect(out).toContain("כל הרשמיים");
    expect(out).toContain('id="leaders-league"');
  });
});
