import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { playersSlides } from "./banner";

// The banner's numbers are written by hand: they are counted again here from the committed data,
// so an export that adds or corrects a game fails until the words are put right.
const DATA = path.join(import.meta.dirname, "../../../../data/static");
const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(DATA, file), "utf8")) as T;

type Game = {
  id: number;
  competition_id: number;
  score_maccabi: number | null;
  score_opponent: number | null;
  /** Given by a ruling: 1 to Maccabi, 2 to the opponent. */
  awarded: 1 | 2 | null;
};
type Official = { person_id: number; role: string; side: string };

/** The official games of a season (an awarded one has a result too), and its longest-serving coach's. */
function count(sport: string, season: string) {
  const official = new Set(
    read<{ id: number; is_official: boolean }[]>(`${sport}/competitions.json`)
      .filter((each) => each.is_official)
      .map((each) => each.id),
  );
  const games = read<Game[]>(`${sport}/games/${season}.json`).filter((game) =>
    official.has(game.competition_id),
  );
  const margins = games.map(
    (game) =>
      ({ 1: 1, 2: -1, 0: (game.score_maccabi ?? 0) - (game.score_opponent ?? 0) })[
        game.awarded ?? 0
      ],
  );
  const ids = new Set(games.map((game) => game.id));
  const coached = new Map<number, number>();
  for (const row of read<(Official & { game_id: number })[]>(`${sport}/officials/${season}.json`)) {
    if (row.role !== "head_coach" || row.side !== "maccabi" || !ids.has(row.game_id)) continue;
    coached.set(row.person_id, (coached.get(row.person_id) ?? 0) + 1);
  }
  return {
    games: games.length,
    wins: margins.filter((margin) => margin > 0).length,
    losses: margins.filter((margin) => margin < 0).length,
    coached: Math.max(0, ...coached.values()),
  };
}

const NUMBERS: Record<string, (of: ReturnType<typeof count>) => string> = {
  "football-2024-25": (of) => `ב־${of.coached} משחקים`,
  "football-1976-77": (of) => `${of.wins} ניצחונות ורק ${of.losses} הפסדים`,
  "basketball-2003-04": (of) => `${of.wins} ניצחונות ב־${of.games} משחקים`,
  "volleyball-2025-26": (of) => `${of.wins} ניצחונות ב־${of.games} משחקים`,
};

it("tells the numbers the data has, in every slide with a number", () => {
  for (const { key, text } of playersSlides()) {
    // A year is not a count: "1976/77".
    const counts = /\d/.test(text.replace(/\d{4}(\/\d\d)?/g, ""));
    expect(key in NUMBERS, `${key} has a number to count`).toBe(counts);
    const [sport = "", ...season] = key.split("-");
    const words = NUMBERS[key]?.(count(sport, season.join("-")));
    if (words !== undefined) expect(text, key).toContain(words);
  }
});
