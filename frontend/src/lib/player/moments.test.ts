import { describe, expect, it } from "vitest";
import type { GameSummary, PlayerPage, Sport } from "../api/types";
import type { MomentsModel } from "../career/moments";
import { momentsModel } from "./moments";
import { period, season, totals } from "./player.fixtures";

type Moment = PlayerPage["moments"][number];
type Event = Moment["events"][number];

const game = (over: Partial<GameSummary> = {}): GameSummary => ({
  id: 1,
  played_on: "1990-05-19",
  kickoff: null,
  competition: { id: 1, name: "ליגה לאומית", official: true, kind: "league" },
  fixture: null,
  opponent: { id: 2, name: "הפועל כפר סבא" },
  home_away: "home",
  venue: null,
  score: { maccabi: 3, opponent: 0 },
  result: "win",
  awarded: null,
  penalties: null,
  title: null,
  ...over,
});

const event = (kind: Event["kind"], number: number | null = null): Event => ({ kind, number });

const moment = (events: Event[], over: Partial<Moment> = {}): Moment => ({
  game: game(),
  events,
  game_number: 1,
  scored: 0,
  more_like_best: 0,
  best_partial: false,
  ...over,
});

/** The section of a player with these stops: 309 games unless said, gone from Maccabi. */
function model(
  moments: Moment[],
  { sport = "football" as Sport, games = 309, current = false } = {},
): MomentsModel {
  const found = momentsModel({
    sport,
    moments,
    total: totals({ games }),
    periods: [period({ current, seasons: [season("2020/21")] })],
  });
  if (found === null) throw new Error("no section");
  return found;
}

const labels = (found: MomentsModel) =>
  found.stops.map((stop) => stop.label.map((part) => part.text).join(""));
const lines = (found: MomentsModel) => found.stops.map((stop) => stop.line);

describe("the high points", () => {
  it("has no section with no stop", () => {
    expect(
      momentsModel({ sport: "football", moments: [], periods: [], total: totals() }),
    ).toBeNull();
  });

  it("tells a stop's game: year, score, opponent, date and competition", () => {
    const [stop] = model([moment([event("debut")])]).stops;
    expect(stop).toMatchObject({
      year: "1990",
      score: "3:0",
      decided: null,
      opponent: "נגד הפועל כפר סבא",
      date: "19 במאי 1990",
      competition: "ליגה לאומית",
      href: "/football/games/1",
    });
  });

  it("joins the labels of one game with commas and a last 'and'", () => {
    const found = model([
      moment([event("debut"), event("first_goal")]),
      moment([event("first_goal"), event("best", 2)]),
      moment([event("debut"), event("first_goal"), event("best", 2)]),
      moment([event("best", 47)]),
    ]);
    expect(labels(found)).toEqual([
      "משחק הבכורה והשער הראשון",
      "השער הראשון והשיא: 2 שערים",
      "משחק הבכורה, השער הראשון והשיא: 2 שערים",
      "השיא במשחק: 47 שערים",
    ]);
  });

  it("names each kind, the title by its game and the game number by its place", () => {
    const won = game({ title: "championship" });
    const found = model([
      moment([event("first_clean_sheet")]),
      moment([event("derby")]),
      moment([event("international")]),
      moment([event("biggest_win")]),
      moment([event("title")], { game: won }),
      moment([event("title")], { game: game({ title: "trophy" }) }),
      moment([event("game_number", 100)]),
      moment([event("game_number", 3)]),
      moment([event("game_number", 2)]),
      moment([event("last")]),
    ]);
    expect(labels(found)).toEqual([
      "הרשת הנקייה הראשונה",
      "הדרבי הראשון",
      "הבכורה הבינלאומית",
      "הניצחון הגדול",
      "זכייה באליפות",
      "זכייה בתואר",
      "המשחק ה־100",
      "המשחק השלישי",
      "המשחק השני",
      "המשחק האחרון",
    ]);
    // a stop labelled by its title says it once
    expect(lines(found)[4]).toBeNull();
  });

  it("says a current player's last game is the last so far", () => {
    expect(labels(model([moment([event("last")])], { current: true }))).toEqual([
      "המשחק האחרון עד כה",
    ]);
  });

  it("tells a career of one game as that game, with what he scored under it", () => {
    const one = [moment([event("debut"), event("best", 2), event("last")], { scored: 2 })];
    expect(labels(model(one, { games: 1 }))).toEqual(["המשחק היחיד"]);
    expect(lines(model(one, { games: 1 }))).toEqual(["2 שערים"]);
    expect(labels(model(one, { games: 1, current: true }))).toEqual(["משחק הבכורה"]);
    expect(lines(model([moment([event("debut")], { scored: 0 })], { games: 1 }))).toEqual([null]);
  });

  it("writes one small line: the title, the games like the record, or the game it came in", () => {
    const found = model([
      moment([event("best", 3)], { more_like_best: 3, game: game({ title: "trophy" }) }),
      moment([event("best", 3)], { more_like_best: 1 }),
      moment([event("best", 3)], { more_like_best: 3 }),
      moment([event("first_goal")], { game_number: 3 }),
      moment([event("first_clean_sheet")], { game_number: 17 }),
      moment([event("first_goal")], { game_number: 1 }),
      moment([event("derby")], { game_number: 3 }),
    ]);
    expect(lines(found)).toEqual([
      "זכייה בתואר",
      "ועוד משחק כזה",
      "ועוד 3 משחקים כאלה",
      "במשחק השלישי",
      "במשחק ה־17",
      null,
      null,
    ]);
  });

  it("stars a record of the known games, with a note by the sport", () => {
    const partial = [moment([event("best", 47)], { best_partial: true })];
    const found = model(partial, { sport: "basketball" });
    expect(found.stops[0]?.label[1]).toEqual({ kind: "number", text: "47" });
    expect(labels(found)).toEqual(["השיא במשחק: 47* נקודות"]);
    expect(found.note).toBe("* לפי המשחקים שבהם הנקודות ידועות");
    expect(model(partial).note).toBe("* לפי המשחקים שבהם הכובשים ידועים");
    expect(model([moment([event("best", 47)])]).note).toBeNull();
  });

  it("still reads right with no score, an unknown opponent or a decided game", () => {
    const [none, awarded] = model([
      moment([event("debut")], {
        game: game({ score: null, result: null, opponent: { id: 0, name: "לא ידוע" } }),
      }),
      moment([event("last")], {
        game: game({ awarded: "loss", result: "loss", score: { maccabi: 0, opponent: 3 } }),
      }),
    ]).stops;
    expect(none).toMatchObject({ score: null, opponent: "נגד יריבה לא ידועה" });
    expect(awarded).toMatchObject({ score: "0:3", decided: "ט׳" });
  });
});
