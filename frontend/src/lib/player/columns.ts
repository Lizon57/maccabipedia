// The player page's table columns, per sport (T29): which numbers a row shows and how each reads.
// A cell is plain text; "–" is an unknown number, never 0 (a 0 is a real 0).
import type { CareerTotals, PlayerPage, Sport } from "../api/types";
import { fixed1, fixed2, formatNumber } from "../format";
import { PLAYER_STAT } from "../labels";

/** A table cell. `star`: a sum of the known games only (volleyball, some basketball players);
 * `ltr`: a made / tried pair, read left to right. */
export type Cell = { text: string; star?: boolean; ltr?: boolean };

export type ColumnDef = {
  key: string;
  /** The short heading, and its full name (the heading's `title`). */
  head: string;
  full: string;
  /** The column the table is about (goals, points, clean sheets): bold. */
  strong: boolean;
  cell: (totals: CareerTotals) => Cell;
};

export const UNKNOWN_CELL: Cell = { text: "–" };

const num = (value: number | null | undefined): Cell =>
  value === null || value === undefined ? UNKNOWN_CELL : { text: formatNumber(value) };

const text = (value: string | null): Cell => (value === null ? UNKNOWN_CELL : { text: value });

/** A sum of goals or points over only some of his games: shown with a star. */
export function isPartial(totals: CareerTotals): boolean {
  return totals.scored !== null && totals.scored_games < totals.games;
}

/** A number, with a star when some of his games are missing from it (null: "–"). */
const starred = (value: number | null | undefined, partial: boolean): Cell =>
  partial && value !== null && value !== undefined ? { ...num(value), star: true } : num(value);

/** The main number of a row (goals, points) with its star. */
export function scoredCell(totals: CareerTotals): Cell {
  if (totals.scored === null) return UNKNOWN_CELL;
  const cell = num(totals.scored);
  return isPartial(totals) ? { ...cell, star: true } : cell;
}

/** Football: the goals shown over all his games, with a star when some game's goals are not
 * known (the sum is a floor, so the average is too). Points: over the games where they are known.
 * "–" when the number is not shown. */
export function perGameCell(sport: Sport, totals: CareerTotals): Cell {
  if (totals.scored === null) return UNKNOWN_CELL;
  if (sport === "football") {
    const cell = text(fixed2(totals.scored, totals.games));
    return isPartial(totals) && cell !== UNKNOWN_CELL ? { ...cell, star: true } : cell;
  }
  return text(fixed1(totals.scored, totals.scored_games));
}

function shots(made: number | null, tried: number | null): Cell {
  if (made === null || tried === null) return UNKNOWN_CELL;
  return { text: `${formatNumber(made)}/${formatNumber(tried)}`, ltr: true };
}

function column(
  key: string,
  stat: readonly [string, string],
  cell: ColumnDef["cell"],
  strong = false,
): ColumnDef {
  return { key, head: stat[0], full: stat[1], strong, cell };
}

const record = (hasDraws: boolean): ColumnDef[] => [
  column("wins", PLAYER_STAT.wins, (t) => num(t.wins)),
  ...(hasDraws ? [column("draws", PLAYER_STAT.draws, (t) => num(t.draws))] : []),
  column("losses", PLAYER_STAT.losses, (t) => num(t.losses)),
];

/** The goalkeeper table has clean sheets where a field player has goals, and neither penalties
 * nor goals per game. */
export function playerColumns(sport: Sport, goalkeeper: boolean): ColumnDef[] {
  const games = column("games", PLAYER_STAT.games, (t) => num(t.games));
  if (sport === "football") {
    const goals = goalkeeper
      ? [column("clean", PLAYER_STAT.cleanSheets, (t) => num(t.football?.clean_sheets), true)]
      : [
          column("goals", PLAYER_STAT.goals, (t) => scoredCell(t), true),
          column("penalties", PLAYER_STAT.penalties, (t) =>
            starred(t.football?.penalties, isPartial(t)),
          ),
          column("per-game", PLAYER_STAT.perGame, (t) => perGameCell(sport, t)),
        ];
    return [
      games,
      column("starts", PLAYER_STAT.starts, (t) => num(t.football?.starts)),
      ...goals,
      column("assists", PLAYER_STAT.assists, (t) =>
        starred(t.football?.assists, (t.football?.assist_games ?? 0) < t.games),
      ),
      column("yellow", PLAYER_STAT.yellow, (t) =>
        starred(t.football?.yellow, (t.football?.card_games ?? 0) < t.games),
      ),
      column("red", PLAYER_STAT.red, (t) =>
        starred(t.football?.red, (t.football?.card_games ?? 0) < t.games),
      ),
      ...record(true),
    ];
  }
  const points = column("points", PLAYER_STAT.points, (t) => scoredCell(t), true);
  const perGame = column("per-game", PLAYER_STAT.perGame, (t) => perGameCell(sport, t));
  if (sport === "basketball") {
    return [
      games,
      points,
      perGame,
      column("two", PLAYER_STAT.two, (t) =>
        shots(t.basketball?.two_made ?? null, t.basketball?.two_att ?? null),
      ),
      column("three", PLAYER_STAT.three, (t) =>
        shots(t.basketball?.three_made ?? null, t.basketball?.three_att ?? null),
      ),
      column("ft", PLAYER_STAT.freeThrows, (t) =>
        shots(t.basketball?.ft_made ?? null, t.basketball?.ft_att ?? null),
      ),
      column("rebounds", PLAYER_STAT.rebounds, (t) => num(t.basketball?.rebounds)),
      column("assists", PLAYER_STAT.basketAssists, (t) => num(t.basketball?.assists)),
      column("steals", PLAYER_STAT.steals, (t) => num(t.basketball?.steals)),
      ...record(false),
    ];
  }
  return [
    games,
    points,
    perGame,
    column("best", PLAYER_STAT.best, (t) => num(t.volleyball?.best)),
    column("ten", PLAYER_STAT.tenPlus, (t) => num(t.volleyball?.ten_plus)),
    ...record(false),
  ];
}

/** A goalkeeper's table and strip swap goals for clean sheets (football, by position). */
export function isGoalkeeper(page: Pick<PlayerPage, "sport" | "position">): boolean {
  return page.sport === "football" && page.position === "goalkeeper";
}

export function cellsOf(columns: readonly ColumnDef[], totals: CareerTotals): Cell[] {
  return columns.map((c) => c.cell(totals));
}
