import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { venueModel } from "@/lib/venue/model";
import { venuePage } from "@/lib/venue/venue.fixtures";
import { VenueView } from "./venue-view";

const render = (count: number, changes = {}) =>
  renderToStaticMarkup(createElement(VenueView, { model: venueModel(venuePage(count, changes)) }));

const sections = (out: string) =>
  ["venue-leaders-heading", "venue-balance", "venue-memory", "venue-games"].filter((id) =>
    out.includes(`id="${id}"`),
  );

describe("what the venue page shows, by its number of games", () => {
  it("one game: only the list, its row linking to the game", () => {
    const out = render(1);
    expect(sections(out)).toEqual(["venue-games"]);
    expect(out).toMatch(/href="\/football\/games\/\d+"/);
    expect(out).not.toContain("תוכן עניינים");
  });

  it("2 to 5 games: the balance table, then the list", () => {
    expect(sections(render(4))).toEqual(["venue-balance", "venue-games"]);
  });

  it("6 games and more: leaders, balance, memory games, the list", () => {
    expect(sections(render(8))).toEqual([
      "venue-leaders-heading",
      "venue-balance",
      "venue-memory",
      "venue-games",
    ]);
  });

  it("links the opponents of the list, not the venue", () => {
    const out = render(4);
    expect(out).toMatch(/href="\/football\/opponents\/\d+"/);
    expect(out).not.toMatch(/href="\/football\/venues\/\d+"/);
  });

  it("has no place line when nothing is known of the place", () => {
    const bare = { city: null, country: null, opened: null, seats: null };
    expect(render(4)).toContain("19,478 מקומות");
    const out = render(4, bare);
    expect(out).not.toContain("מקומות");
    expect(out).not.toMatch(/<\/h1><p/);
  });
});
