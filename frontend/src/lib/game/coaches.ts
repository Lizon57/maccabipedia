// The coaches of a game whose team has no table (T64): a known coach is still told, even when the
// game has no lineup at all. Where a table is drawn, the coach stands in its `TeamHeading`.
import type { Boxscore, TeamSide } from "../api/types";

export type CoachLine = { side: TeamSide; teamName: string; coach: string };

/** One line per team with a known coach and no table; `drawn` are the sides the sport's own
 * model drew (not `players.length`: basketball draws no table when no stat is known). A
 * placeholder coach is unknown, in every sport. */
export function buildCoaches(boxscore: Boxscore, drawn: readonly TeamSide[]): CoachLine[] {
  return boxscore.sides.flatMap((side) =>
    side.coach && !side.coach.placeholder && !drawn.includes(side.side)
      ? [{ side: side.side, teamName: side.team_name, coach: side.coach.name }]
      : [],
  );
}
