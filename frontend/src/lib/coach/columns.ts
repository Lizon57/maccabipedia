// The columns of a coach's career table (T135): his record, then Maccabi's own numbers under him.

import type { CoachTotals, Sport, TeamSum } from "../api/types";
import { type Cell, type ColumnDef, column, numberCell, UNKNOWN_CELL } from "../career/columns";
import { formatNumber, percent } from "../format";
import { AGAINST_HEAD, COACH_STAT, FOR_HEAD, PLAYER_STAT, SCORED_LABEL } from "../labels";

type Column = ColumnDef<CoachTotals>;

/** A number of the record. Games with no known result are not in it: "*", and "–" when none of the
 * row's games has one (never 0). */
export function recordCell(totals: CoachTotals, text: (totals: CoachTotals) => string): Cell {
  const { games, no_result } = totals.record;
  if (games > 0 && no_result === games) return UNKNOWN_CELL;
  return { text: text(totals), ...(no_result > 0 && { star: true }) };
}

function teamCell(sum: TeamSum | undefined): Cell {
  const cell = numberCell(sum?.value);
  return sum?.partial === true ? { ...cell, star: true } : cell;
}

const football = (stat: "assists" | "yellow" | "red"): Column =>
  column(stat, PLAYER_STAT[stat], (t) => teamCell(t.football?.[stat]));

type BasketballStat = "assists" | "rebounds" | "blocks" | "steals" | "turnovers" | "fouls";

const basketball = (key: BasketballStat, head: readonly [string, string]): Column =>
  column(key, head, (t) => teamCell(t.basketball?.[key]));

const TEAM_COLUMNS: Record<Sport, Column[]> = {
  football: [football("assists"), football("yellow"), football("red")],
  basketball: [
    basketball("assists", PLAYER_STAT.basketAssists),
    basketball("rebounds", PLAYER_STAT.rebounds),
    basketball("blocks", COACH_STAT.blocks),
    basketball("steals", PLAYER_STAT.steals),
    basketball("turnovers", COACH_STAT.turnovers),
    basketball("fouls", COACH_STAT.fouls),
  ],
  volleyball: [],
};

export const TEAM_COUNT: Record<Sport, number> = {
  football: TEAM_COLUMNS.football.length,
  basketball: TEAM_COLUMNS.basketball.length,
  volleyball: TEAM_COLUMNS.volleyball.length,
};

export function coachColumns(sport: Sport): Column[] {
  const isFootball = sport === "football";
  const count = (of: (t: CoachTotals) => number) => (t: CoachTotals) =>
    recordCell(t, () => formatNumber(of(t)));
  const scored = SCORED_LABEL[sport];
  return [
    column("games", PLAYER_STAT.games, (t) => numberCell(t.record.games)),
    column(
      "wins",
      PLAYER_STAT.wins,
      count((t) => t.record.wins),
      true,
    ),
    ...(isFootball
      ? [
          column(
            "draws",
            PLAYER_STAT.draws,
            count((t) => t.record.draws),
          ),
        ]
      : []),
    column(
      "losses",
      PLAYER_STAT.losses,
      count((t) => t.record.losses),
    ),
    column("percent", COACH_STAT.percent, (t) =>
      recordCell(t, () => `${percent(t.record.wins, t.record.games)}%`),
    ),
    column(
      "scored",
      [FOR_HEAD, `${scored} ${FOR_HEAD}`],
      count((t) => t.record.scored),
    ),
    column(
      "conceded",
      [AGAINST_HEAD, `${scored} ${AGAINST_HEAD}`],
      count((t) => t.record.conceded),
    ),
    ...(isFootball
      ? [
          column(
            "cleanSheets",
            COACH_STAT.cleanSheets,
            count((t) => t.record.clean_sheets),
          ),
        ]
      : []),
    ...TEAM_COLUMNS[sport],
  ];
}
