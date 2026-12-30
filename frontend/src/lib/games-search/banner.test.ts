import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import type { Sport } from "../api/types";
import { CLUBS, DUEL, gamesSlides, OTHER_CLUBS, PICKED, STEPS } from "./banner";

// The banner's numbers and club IDs are written by hand: they are counted again here from the
// committed data, so an export that adds or corrects a game fails until they are put right.
const DATA = path.join(import.meta.dirname, "../../../../data/static");
const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(DATA, file), "utf8")) as T;

type Game = {
  competition_id: number;
  opponent_id: number;
  home_away: number | null;
  score_maccabi: number | null;
  score_opponent: number | null;
  penalties: 1 | 2 | null;
  awarded: 1 | 2 | null;
};
type Team = { id: number; group_id: number; group_name: string };

const won = (game: Game): boolean | null => {
  const decided = game.awarded ?? game.penalties;
  if (decided !== null) return decided === 1;
  if (game.score_maccabi === null || game.score_opponent === null) return null;
  return game.score_maccabi === game.score_opponent
    ? null
    : game.score_maccabi > game.score_opponent;
};

/** The official games against a club's group, and the group's ID. */
function against(sport: Sport, name: string) {
  const teams = read<Team[]>(`${sport}/teams.json`);
  const group = teams.find((team) => team.group_name === name)?.group_id;
  const ids = new Set(teams.filter((team) => team.group_id === group).map((team) => team.id));
  const official = new Set(
    read<{ id: number; is_official: boolean }[]>(`${sport}/competitions.json`)
      .filter((each) => each.is_official)
      .map((each) => each.id),
  );
  const games = readdirSync(path.join(DATA, sport, "games"))
    .flatMap((file) => read<Game[]>(`${sport}/games/${file}`))
    .filter((game) => official.has(game.competition_id) && ids.has(game.opponent_id));
  return { group, games };
}

it("names each club by its ID and tells the numbers the data has", () => {
  const picked = against("football", PICKED);
  expect(picked.group).toBe(CLUBS.telAviv);
  for (const { name, games } of OTHER_CLUBS) {
    expect(against("football", name).games, name).toHaveLength(games);
  }

  const jerusalem = against("basketball", "הפועל ירושלים");
  expect(jerusalem.group).toBe(CLUBS.jerusalem);
  const away = jerusalem.games.filter((game) => game.home_away === 2);
  expect(STEPS.map((step) => step.games)).toEqual([
    jerusalem.games.length,
    away.length,
    away.filter((game) => won(game) === true).length,
  ]);

  const asher = against("volleyball", "הפועל מטה אשר");
  expect(asher.group).toBe(CLUBS.asher);
  expect([DUEL.games, DUEL.wins, DUEL.losses]).toEqual([
    asher.games.length,
    asher.games.filter((game) => won(game) === true).length,
    asher.games.filter((game) => won(game) === false).length,
  ]);
});

it("has a button a slide that lands on its search", () => {
  expect(gamesSlides().map((slide) => slide.href)).toEqual([
    "/games?opponent=595#results",
    "/games?sport=basketball&opponent=528&place=away&result=win#results",
    "/games?sport=volleyball&opponent=632#results",
    "/games?kind=international&place=away&result=win#results",
  ]);
});
