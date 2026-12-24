// The basketball statistics tables "סטטיסטיקה" as data (T15): per team the columns the game
// has, the players who played (starters then bench, each by minutes), the totals row and the lines
// under it.
import type { Boxscore, BoxscoreSide, PlayerLine, TeamSide } from "../api/types";
import { percent } from "../format";
import { playerHref } from "../routes";

type Stats = NonNullable<PlayerLine["basketball"]>;
type StatKey = keyof Stats;

export type StatColumn = {
  key: string;
  /** The abbreviation in the head: "דק׳", "2 נק׳". */
  label: string;
  /** Its full words, on hover and for screen readers. */
  title: string;
  /** Points are the strong cell; a made/attempts column also has a percentage in the totals. */
  strong?: boolean;
} & ({ made: StatKey; attempts: StatKey } | { value: StatKey });

const COLUMNS: StatColumn[] = [
  { key: "minutes", label: "דק׳", title: "דקות", value: "minutes" },
  { key: "points", label: "נק׳", title: "נקודות", value: "points", strong: true },
  {
    key: "two",
    label: "2 נק׳",
    title: "קליעות מ-2 (קלע/ניסה)",
    made: "two_made",
    attempts: "two_att",
  },
  {
    key: "three",
    label: "3 נק׳",
    title: "קליעות מ-3 (קלע/ניסה)",
    made: "three_made",
    attempts: "three_att",
  },
  {
    key: "ft",
    label: "עונשין",
    title: "זריקות עונשין (קלע/ניסה)",
    made: "ft_made",
    attempts: "ft_att",
  },
  { key: "rebounds", label: "ריב׳", title: "ריבאונדים", value: "rebounds" },
  { key: "assists", label: "אס׳", title: "אסיסטים", value: "assists" },
  { key: "steals", label: "חט׳", title: "חטיפות", value: "steals" },
  { key: "blocks", label: "חס׳", title: "חסימות", value: "blocks" },
  { key: "turnovers", label: "איב׳", title: "איבודים", value: "turnovers" },
  { key: "fouls", label: "עב׳", title: "עבירות", value: "fouls" },
];

export type StatCell = {
  /** "18", "6/8", "–" when the value is unknown for this player. */
  text: string;
  /** The made/attempts total's percentage, "66%"; null elsewhere or with no attempts. */
  percentText: string | null;
};

export type BasketballRow = {
  line: number;
  name: string;
  /** His player page, or null (off, or he has none): the name stays plain text. */
  href: string | null;
  /** The wiki's stand-in for an unknown player: show "לא ידוע", muted. */
  placeholder: boolean;
  number: number | null;
  /** Came off the bench (tinted); only on a team whose starters the wiki flags. */
  substitute: boolean;
  cells: StatCell[];
};

export type BasketballSide = {
  side: TeamSide;
  teamName: string;
  /** False when nobody on the team has a known shirt number: no מס׳ column. */
  showNumbers: boolean;
  columns: StatColumn[];
  /** Players who played: starters, then the bench; each by minutes, points, shirt number. */
  rows: BasketballRow[];
  totals: StatCell[];
  /** Names (a stand-in shows "לא ידוע"), in the wiki's order. */
  notPlayed: { name: string; placeholder: boolean; href: string | null }[];
  /** The coach's name; null shows "לא ידוע". */
  coach: string | null;
};

export type BasketballModel = {
  sides: BasketballSide[];
  columns: StatColumn[];
  /** Some team has tinted bench rows (the legend line "עלה מהספסל"). */
  hasBench: boolean;
};

const UNKNOWN_CELL = "–";

function played(side: BoxscoreSide): PlayerLine[] {
  return side.players.filter((p) => p.played !== false && p.basketball !== null);
}

function hasValue(line: PlayerLine, key: StatKey): boolean {
  return line.basketball?.[key] != null;
}

function visibleColumns(sides: BoxscoreSide[]): StatColumn[] {
  const lines = sides.flatMap(played);
  return COLUMNS.filter((column) =>
    "value" in column
      ? lines.some((l) => hasValue(l, column.value))
      : lines.some((l) => hasValue(l, column.made) && hasValue(l, column.attempts)),
  );
}

function cellOf(stats: Stats, column: StatColumn): StatCell {
  if ("value" in column) {
    const value = stats[column.value];
    return { text: value === null ? UNKNOWN_CELL : String(value), percentText: null };
  }
  const made = stats[column.made];
  const attempts = stats[column.attempts];
  if (made === null || attempts === null) return { text: UNKNOWN_CELL, percentText: null };
  return { text: `${made}/${attempts}`, percentText: null };
}

/** The sum of the known values; null when every line is unknown (the total is then "–", not 0). */
function sumKnown(lines: PlayerLine[], key: StatKey): number | null {
  const known = lines.map((l) => l.basketball?.[key]).filter((v): v is number => v != null);
  return known.length === 0 ? null : known.reduce((total, v) => total + v, 0);
}

function totalOf(lines: PlayerLine[], column: StatColumn): StatCell {
  if ("value" in column) {
    const total = sumKnown(lines, column.value);
    return { text: total === null ? UNKNOWN_CELL : String(total), percentText: null };
  }
  const made = sumKnown(lines, column.made);
  const attempts = sumKnown(lines, column.attempts);
  if (made === null || attempts === null) return { text: UNKNOWN_CELL, percentText: null };
  return {
    text: `${made}/${attempts}`,
    percentText: attempts > 0 ? `${percent(made, attempts)}%` : null,
  };
}

/** Larger first; an unknown value after every known one. */
function byDescending(a: number | null | undefined, b: number | null | undefined): number {
  if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1;
  return b - a;
}

function byNumber(a: number | null, b: number | null): number {
  if (a === null || b === null) return a === null ? (b === null ? 0 : 1) : -1;
  return a - b;
}

/** Starters first, then the bench (only where the wiki flags starters); each group by minutes,
 * then points, then shirt number; the sort is stable, so the wiki's order breaks the last tie. */
function ordered(lines: PlayerLine[], hasStarters: boolean): PlayerLine[] {
  const bench = (l: PlayerLine) => (hasStarters && l.starter === false ? 1 : 0);
  return [...lines].sort(
    (a, b) =>
      bench(a) - bench(b) ||
      byDescending(a.basketball?.minutes, b.basketball?.minutes) ||
      byDescending(a.basketball?.points, b.basketball?.points) ||
      byNumber(a.number, b.number),
  );
}

function sideModel(side: BoxscoreSide, columns: StatColumn[]): BasketballSide {
  const lines = played(side);
  const hasStarters = side.players.some((p) => p.starter === true);
  return {
    side: side.side,
    teamName: side.team_name,
    showNumbers: lines.some((l) => l.number !== null),
    columns,
    rows: ordered(lines, hasStarters).map((l) => ({
      line: l.line,
      name: l.person.name,
      href: playerHref(l.person),
      placeholder: l.person.placeholder,
      number: l.number,
      substitute: hasStarters && l.starter === false,
      cells: columns.map((c) => cellOf(l.basketball as Stats, c)),
    })),
    totals: columns.map((c) => totalOf(lines, c)),
    notPlayed: side.players
      .filter((p) => p.played === false)
      .map((p) => ({
        name: p.person.name,
        placeholder: p.person.placeholder,
        href: playerHref(p.person),
      })),
    coach: side.coach?.name ?? null,
  };
}

/** The statistics tables of a basketball game; null when no team has a stat line. */
export function buildBasketball(boxscore: Boxscore): BasketballModel | null {
  const columns = visibleColumns(boxscore.sides);
  if (columns.length === 0) return null;
  // A team with no player rows (the wiki has only the other team's) gets no table.
  const sides = boxscore.sides
    .filter((side) => side.players.length > 0)
    .map((side) => sideModel(side, columns));
  if (sides.length === 0) return null;
  return { sides, columns, hasBench: sides.some((s) => s.rows.some((r) => r.substitute)) };
}
