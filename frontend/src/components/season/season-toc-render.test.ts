import { createElement, Fragment, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageToc } from "@/components/ui/page-toc/page-toc";
import type { CompetitionRef, GameSummary, SeasonGames as SeasonData } from "@/lib/api/types";
import type { TocOn } from "@/lib/page-features";
import type { TocPart } from "@/lib/page-toc";
import { seasonGamesModel } from "@/lib/season/games";
import { squadModel } from "@/lib/season/squad";
import { coach, player, seasonWith } from "@/lib/season/squad.fixtures";
import { seasonToc } from "@/lib/season/toc";
import { SeasonGames } from "./season-games";
import { SquadSection } from "./squad-section";

const LEAGUE: CompetitionRef = { id: 1, name: "ליגת העל", official: true, kind: "league" };
const CUP: CompetitionRef = { id: 2, name: "גביע המדינה", official: true, kind: "cup" };

// createElement takes the children as its third argument; the type asks for them in the props.
const Toc = PageToc as unknown as FunctionComponent<{ parts: TocPart[]; on: TocOn }>;

let nextId = 100;
function game(competition: CompetitionRef): GameSummary {
  nextId += 1;
  return {
    id: nextId,
    played_on: "2021-08-29",
    kickoff: null,
    competition,
    fixture: "מחזור 1",
    opponent: { id: 7, name: "הפועל חיפה" },
    home_away: "home",
    venue: null,
    score: { maccabi: 3, opponent: 2 },
    result: "win",
    awarded: null,
    penalties: null,
    title: null,
  };
}

function season(competitions: CompetitionRef[]): SeasonData {
  const base = seasonWith("football", {
    coaches: [coach({})],
    players: [
      player({ position: "goalkeeper" }),
      player({ position: "defender" }),
      player({ position: "defender" }),
    ],
  });
  return { ...base, games: competitions.map(game) };
}

/** The page the way the season page builds it. */
function page(data: SeasonData): string {
  const squad = squadModel(data);
  const kinds = seasonGamesModel(data);
  const toc = seasonToc(squad, kinds);
  const sections = createElement(
    Fragment,
    null,
    squad === null ? null : createElement(SquadSection, { model: squad }),
    createElement(SeasonGames, { kinds, sport: "football" }),
  );
  return renderToStaticMarkup(
    createElement(Toc, { parts: toc, on: { phone: true, computer: true } }, sections),
  );
}

describe("the season page's table of contents", () => {
  const out = page(season([LEAGUE, CUP, LEAGUE]));
  const hrefs = [...out.matchAll(/href="#([^"]+)"/g)].map((m) => m[1] as string);

  it("is one navigation named תוכן עניינים", () => {
    expect(out.match(/<nav /g)).toHaveLength(1);
    expect(out).toContain('aria-label="תוכן עניינים"');
  });

  it("links to ids that each exist exactly once in the sections", () => {
    const real = hrefs.filter((href) => href !== "top");
    expect(real).toContain("games-cup");
    expect(real).toContain("squad-staff-heading");
    expect(real).toContain("squad-position-defender");
    for (const href of new Set(real)) {
      expect(out.match(new RegExp(`id="${href}"`, "g")), href).toHaveLength(1);
    }
  });

  it("has a link to the top, and the games tab opens from its address", () => {
    expect(hrefs).toContain("top");
    // The cup's panel is the tab panel itself, so the address lands on it.
    expect(out).toMatch(
      /<div[^>]*id="games-cup"[^>]*role="tabpanel"|role="tabpanel"[^>]*id="games-cup"/,
    );
  });

  it("reads counts with their noun, for a reader", () => {
    expect(out).toContain(", 2 שחקנים");
    expect(out).toContain(", 2 משחקים");
    expect(out).toContain(", שחקן אחד");
  });

  it("marks nothing as current from the server", () => {
    expect(out).not.toContain("aria-current");
  });
});

describe("the season page's folding bars", () => {
  const out = page(season([LEAGUE, CUP, LEAGUE]));
  const contentStart = out.search(/<div class="[^"]*content[^"]*">/);
  it("gives the squad and the games a folding bar each, open", () => {
    expect(out).not.toContain("data-closed");
    // The server form of the bar: the heading holds the face span, then the content wrapper.
    expect(out).toMatch(
      /<h2 id="squad-heading"[^>]*><span class="[^"]*fold[^"]*">.*?<\/h2><div class="[^"]*content[^"]*">/,
    );
    // The games' title opens its legend, so the face stands beside the heading (`BesideBar`).
    expect(out).toMatch(
      /<h2 id="games-heading"[^>]*><button[^>]*>.*?<\/h2><span class="[^"]*fold[^"]*">/,
    );
    expect(out.match(/<div class="[^"]*content[^"]*">/g)).toHaveLength(2);
  });
  it("keeps the squad's first line first inside its content when partial", () => {
    const base = season([LEAGUE]);
    const html = page({ ...base, squad: { ...base.squad, lineups_partial: true } });
    const note = html.indexOf("לפי ההרכבים הידועים");
    const content = html.search(/<div class="[^"]*content[^"]*">/);
    expect(note).toBeGreaterThan(content);
    // Nothing of the squad comes before it: no staff card and no position row.
    expect(note).toBeLessThan(html.indexOf('id="squad-position-'));
    expect(html.slice(content, note)).not.toContain("<li");
    expect(contentStart).toBeGreaterThan(0);
  });
  it("gives a season with no games the same folding bar over its line", () => {
    const none = renderToStaticMarkup(
      createElement(SeasonGames, { kinds: [], sport: "football", noGames: true }),
    );
    expect(none).toMatch(/<h2 id="games-heading"[^>]*><span class="[^"]*fold[^"]*">/);
    expect(none).toContain("אין משחקים ידועים לעונה זו");
    expect(none).not.toContain("data-closed");
  });
});
