import { describe, expect, it } from "vitest";
import { venueModel } from "./model";
import { venuePage } from "./venue.fixtures";

const labels = (count: number, home = 0) =>
  venueModel(venuePage(count, { home_games: home })).facts.map((fact) => fact.label);

describe("the venue page's model", () => {
  it("says the city with the country abroad, the opening year and the seats", () => {
    expect(venueModel(venuePage(3)).where).toEqual([
      "אלקמאר, הולנד",
      "נפתח ב־2006",
      "19,478 מקומות",
    ]);
  });

  it("leaves out what is not known, with no dash", () => {
    const bare = { city: null, country: null, opened: null, seats: null };
    expect(venueModel(venuePage(3, bare)).where).toEqual([]);
    expect(venueModel(venuePage(3, { country: "ישראל" })).where[0]).toBe("אלקמאר");
  });

  it("has the home games as a sixth fact only when there are any", () => {
    expect(labels(8)).toHaveLength(5);
    expect(labels(8, 867)).toHaveLength(6);
    expect(labels(8, 867).at(-1)).toBe("משחקי בית");
  });

  it("opens the place's wins in the search", () => {
    expect(venueModel(venuePage(8)).facts[0]?.href).toBe("/games?venue=55&result=win#results");
  });

  it("has one fact for one game, its result and score", () => {
    const model = venueModel(venuePage(1, { home_games: 1 }));
    expect(model.single).toBe(true);
    expect(model.facts).toEqual([
      { label: "תוצאה", value: expect.any(String), score: expect.stringMatching(/^\d+:\d+$/) },
    ]);
  });

  it("says a dash for one game with no known result", () => {
    const page = venuePage(1);
    const games = page.games.map((game) => ({ ...game, result: null, score: null }));
    expect(venueModel({ ...page, games }).facts).toEqual([{ label: "תוצאה", value: "–" }]);
  });

  it("asks for every game only when the page does not hold them all", () => {
    expect(venueModel(venuePage(8)).record.gamesAddress).toBeNull();
    expect(venueModel(venuePage(12)).record.gamesAddress).toBe(
      "/api/sports/football/venues/55/games",
    );
  });

  it("names the branch in the title and leads back to its portal", () => {
    const model = venueModel(venuePage(3));
    expect(model.pageTitle).toBe("אצטדיון אפאס · כדורגל");
    expect(model.breadcrumb[1]).toMatchObject({ label: "מתקנים", href: "/venues" });
  });
});
