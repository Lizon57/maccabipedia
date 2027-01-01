import { describe, expect, it } from "vitest";
import { achievement, competitionPage, season } from "./competition.fixtures";
import { competitionModel, shownSeasons } from "./model";

const labels = (count: number, won = 0) =>
  competitionModel(competitionPage(count, { won })).facts.map((fact) => fact.label);

describe("the competition page's model", () => {
  it("has the wins in the box, the games then among the facts", () => {
    const model = competitionModel(competitionPage(8, { won: 9 }));
    expect([model.count, model.word]).toEqual([9, "זכיות"]);
    expect(labels(8, 9)).toHaveLength(6);
    expect(labels(8, 9)[0]).toBe("משחקים");
  });

  it("has the games in the box with no win, and no games fact beside it", () => {
    const model = competitionModel(competitionPage(8));
    expect([model.count, model.word]).toEqual([8, "משחקים"]);
    expect(labels(8)).not.toContain("משחקים");
  });

  it("opens the competition's wins in the search", () => {
    const page = competitionPage(8);
    expect(competitionModel(page).facts[0]?.href).toBe(
      `/games?competition=${page.id}&result=win#results`,
    );
  });

  it("has one fact for one game", () => {
    expect(labels(1, 2)).toEqual(["תוצאה"]);
  });

  it("says the seasons, the runner-ups and the other names under the title", () => {
    const page = competitionPage(8, {
      seasons_count: 42,
      runner_up: 5,
      names: ["גביע ליליאן"],
      seasons: [season(2026), season(1984)],
    });
    expect(competitionModel(page).where).toEqual([
      "42 עונות, 1984/85 עד 2026/27",
      "5 סגנויות",
      "כולל גם: גביע ליליאן",
    ]);
    const one = competitionPage(8, { seasons_count: 1, seasons: [season(1947)] });
    expect(competitionModel(one).where).toEqual(["עונה אחת, 1947/48"]);
  });

  it("says a season's result, its other name and its title game", () => {
    const game = competitionPage(8).games[0];
    if (game === undefined) throw new Error("no game in the fixture");
    const page = competitionPage(8, {
      seasons: [
        season(2023, {
          achievements: [achievement(null, "trophy")],
          title_game: { ...game, penalties: "won" },
        }),
        season(1966, {
          name: "גביע ליליאן",
          achievements: [
            achievement(null, "trophy", "1966/67"),
            achievement("גמר", null, "1967/68"),
          ],
        }),
        season(1950),
      ],
    });
    const [won, two, none] = competitionModel(page).seasons.rows;
    expect(won).toMatchObject({ won: true, name: null, results: [{ text: "זכייה" }] });
    expect(won?.titleGame).toMatchObject({ penalties: true, href: `/football/games/${game.id}` });
    expect(two?.name).toBe("גביע ליליאן");
    expect(two?.results.map((each) => each.text)).toEqual(["1966/67: זכייה", "1967/68: גמר"]);
    expect(none).toMatchObject({ won: false, results: [{ text: null }] });
  });

  it("keys two results of one competition with no edition apart", () => {
    const twice = season(1958, {
      achievements: [achievement(null, "trophy"), achievement("גמר")],
    });
    const [row] = competitionModel(competitionPage(8, { seasons: [twice] })).seasons.rows;
    expect(new Set(row?.results.map((each) => each.key)).size).toBe(2);
  });

  it("leaves only the won seasons when the switch says so", () => {
    const seasons = [
      season(2024, { achievements: [achievement("גמר")] }),
      season(2023, { achievements: [achievement(null, "trophy")] }),
      season(2022),
    ];
    const { rows } = competitionModel(competitionPage(8, { seasons })).seasons;
    expect(shownSeasons(rows, false)).toHaveLength(3);
    expect(shownSeasons(rows, true).map((row) => row.season)).toEqual(["2023/24"]);
  });

  it("has the switch from 3 wins", () => {
    expect(competitionModel(competitionPage(8, { won: 2 })).seasons.switchWins).toBeNull();
    expect(competitionModel(competitionPage(8, { won: 3 })).seasons.switchWins).toBe(3);
  });

  it("asks for every game only when the page does not hold them all", () => {
    expect(competitionModel(competitionPage(8)).record.gamesAddress).toBeNull();
    expect(competitionModel(competitionPage(12)).record.gamesAddress).toBe(
      "/api/sports/football/competitions/9/games",
    );
  });
});
