// The volleyball players tables "שחקנים" as data (T15): per team each player's points with a bar,
// the footer (player points, the opponent's errors, the total), the players who did not play.
import type { Boxscore, BoxscoreSide, PlayerLine, TeamSide } from "../api/types";
import { playerHref } from "../routes";

export type VolleyballRow = {
  line: number;
  name: string;
  /** His player page, or null (off, or he has none): the name stays plain text. */
  href: string | null;
  /** The wiki's stand-in for an unknown player: show "לא ידוע", muted. */
  placeholder: boolean;
  number: number | null;
  points: number | null;
  /** Bar length, 0-100, scaled to the highest scorer of either team; 0 for no points. */
  share: number;
  /** 0 points: muted, no bar. */
  muted: boolean;
};

export type VolleyballFooter = {
  /** The sum of the players' points. */
  playerPoints: number;
  /** The team's points minus the players': null when below 0 or the team total is unknown. */
  opponentErrors: number | null;
  /** The team's points (the sum of its set points); null when the sets are unknown. */
  totalPoints: number | null;
};

export type VolleyballSide = {
  side: TeamSide;
  teamName: string;
  /** False when nobody on the team has a known shirt number: no מס׳ column. */
  showNumbers: boolean;
  /** False for a team with no recorded player points (the names-only seasons): no points column. */
  hasPoints: boolean;
  rows: VolleyballRow[];
  footer: VolleyballFooter | null;
  /** "גיא כהן (8)": who did not play, with the number when known. */
  notPlayed: { name: string; placeholder: boolean; href: string | null; number: number | null }[];
  coach: string | null;
};

export type VolleyballModel = {
  sides: VolleyballSide[];
  /** Some team has points: the note about how a player's points are counted shows. */
  hasPoints: boolean;
};

/** By points, highest first (an unknown count last), then shirt number (none last), then the
 * wiki's order: the sort is stable. */
function ordered(lines: PlayerLine[]): PlayerLine[] {
  const last = (n: number | null, dir: 1 | -1) => (n === null ? Number.POSITIVE_INFINITY : dir * n);
  return [...lines].sort(
    (a, b) => last(a.points, -1) - last(b.points, -1) || last(a.number, 1) - last(b.number, 1),
  );
}

function sideModel(side: BoxscoreSide, max: number): VolleyballSide {
  const lines = side.players.filter((p) => p.played !== false);
  const hasPoints = lines.some((l) => l.points !== null);
  const rows = ordered(lines).map((l: PlayerLine): VolleyballRow => {
    const points = l.points;
    const value = points ?? 0;
    return {
      line: l.line,
      name: l.person.name,
      href: playerHref(l.person),
      placeholder: l.person.placeholder,
      number: l.number,
      points,
      share: max > 0 && value > 0 ? Math.round((value / max) * 1000) / 10 : 0,
      muted: points === 0,
    };
  });
  const playerPoints = rows.reduce((sum, r) => sum + (r.points ?? 0), 0);
  const errors = side.total_points === null ? null : side.total_points - playerPoints;
  return {
    side: side.side,
    teamName: side.team_name,
    showNumbers: lines.some((l) => l.number !== null),
    hasPoints,
    rows,
    footer: hasPoints
      ? {
          playerPoints,
          opponentErrors: errors !== null && errors >= 0 ? errors : null,
          totalPoints: side.total_points,
        }
      : null,
    notPlayed: side.players
      .filter((p) => p.played === false)
      .map((p) => ({
        name: p.person.name,
        placeholder: p.person.placeholder,
        href: playerHref(p.person),
        number: p.number,
      })),
    coach: side.coach?.name ?? null,
  };
}

/** The players tables of a volleyball game; null when no team has players. */
export function buildVolleyball(boxscore: Boxscore): VolleyballModel | null {
  if (boxscore.sides.every((s) => s.players.length === 0)) return null;
  const max = Math.max(
    0,
    ...boxscore.sides.flatMap((s) =>
      s.players.filter((p) => p.played !== false).map((p) => p.points ?? 0),
    ),
  );
  // A team with no player rows gets no table.
  const sides = boxscore.sides
    .filter((side) => side.players.length > 0)
    .map((side) => sideModel(side, max));
  return { sides, hasPoints: sides.some((s) => s.hasPoints) };
}
