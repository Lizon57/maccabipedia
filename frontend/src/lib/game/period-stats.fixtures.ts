// Basketball and volleyball boxscore fixtures for the view-model tests (T15), built from short
// specs the way the API serves them (the all-zero rule is the backend's, so nulls come in as nulls).
import type { Boxscore, BoxscorePeriod, PlayerLine } from "../api/types";

type Stats = NonNullable<PlayerLine["basketball"]>;

export const BASKETBALL_NAMES = { maccabi: "מכבי תל אביב", opponent: "ריאל מדריד" };
export const VOLLEYBALL_NAMES = { maccabi: "מכבי תל אביב", opponent: "הפועל מטה אשר/עכו" };

export function period(
  kind: BoxscorePeriod["kind"],
  number: number,
  maccabi: number,
  opponent: number,
): BoxscorePeriod {
  return { kind, number, maccabi, opponent };
}

const QUARTERS = [
  period("quarter", 1, 17, 27),
  period("quarter", 2, 40, 21),
  period("quarter", 3, 19, 26),
  period("quarter", 4, 16, 17),
];

export const stats = (over: Partial<Stats> = {}): Stats => ({
  minutes: 20,
  points: 10,
  two_made: 3,
  two_att: 6,
  three_made: 1,
  three_att: 2,
  ft_made: 1,
  ft_att: 2,
  rebounds: 4,
  assists: 2,
  steals: 1,
  blocks: 0,
  turnovers: 1,
  fouls: 2,
  ...over,
});

type Spec = {
  name: string;
  number?: number | null;
  starter?: boolean | null;
  played?: boolean;
  stats?: Partial<Stats>;
  placeholder?: boolean;
  points?: number | null;
};

function line(i: number, spec: Spec, kind: "basketball" | "volleyball"): PlayerLine {
  const played = spec.played ?? true;
  return {
    line: i,
    person: { id: i, name: spec.name, placeholder: spec.placeholder ?? false, has_page: false },
    number: spec.number ?? null,
    starter: spec.starter ?? null,
    captain: false,
    goalkeeper: null,
    played,
    basketball:
      kind === "basketball" ? stats(played ? spec.stats : { minutes: 0, points: 0 }) : null,
    points: kind === "volleyball" ? (spec.points ?? null) : null,
  };
}

function build(
  kind: "basketball" | "volleyball",
  names: { maccabi: string; opponent: string },
  maccabi: Spec[],
  opponent: Spec[],
  periods: BoxscorePeriod[],
  totals: [number | null, number | null] = [null, null],
  coaches: [string | null, string | null] = ["עודד קטש", null],
): Boxscore {
  const side = (
    s: "maccabi" | "opponent",
    specs: Spec[],
    offset: number,
    coach: string | null,
  ) => ({
    side: s,
    team_name: names[s],
    coach:
      coach === null
        ? null
        : { id: 900 + offset, name: coach, placeholder: false, has_page: false },
    total_points: totals[s === "maccabi" ? 0 : 1],
    players: specs.map((spec, i) => line(offset + i + 1, spec, kind)),
  });
  return {
    sides: [
      side("maccabi", maccabi, 0, coaches[0]),
      side("opponent", opponent, maccabi.length, coaches[1]),
    ],
    periods,
    events: [],
    extra_time: null,
  };
}

/** 92:91, four quarters; Maccabi flags starters, the opponent does not. */
export function basketballGame(periods: BoxscorePeriod[] = QUARTERS): Boxscore {
  return build(
    "basketball",
    BASKETBALL_NAMES,
    [
      {
        name: "אושיי בריסט",
        number: 10,
        starter: true,
        stats: { points: 18, two_made: 6, two_att: 8 },
      },
      {
        name: "לוני ווקר",
        number: 8,
        starter: true,
        stats: { points: 27, two_made: 3, two_att: 6 },
      },
      {
        name: "טי.ג׳יי ליף",
        number: 22,
        starter: false,
        stats: { points: 9, two_made: 3, two_att: 7 },
      },
      { name: "ג׳ון דיברתולומיאו", number: 5, starter: false, played: false },
    ],
    [
      { name: "מריו הזוניה", number: 11, stats: { points: 24 } },
      { name: "טריי ליילס", number: 0, stats: { points: 16 } },
      {
        name: "לא-ידוע-ריאל",
        placeholder: true,
        stats: { points: 0, three_att: 0, three_made: 0 },
      },
    ],
    periods,
    [92, 91],
  );
}

export const FOUR_QUARTERS = QUARTERS;

export function threeOvertimes(): BoxscorePeriod[] {
  return [
    period("quarter", 1, 20, 22),
    period("quarter", 2, 25, 23),
    period("quarter", 3, 22, 22),
    period("quarter", 4, 18, 18),
    period("overtime", 1, 6, 6),
    period("overtime", 2, 5, 5),
    period("overtime", 3, 9, 7),
  ];
}

export function halvesOnly(): BoxscorePeriod[] {
  return [period("half", 1, 56, 40), period("half", 2, 63, 53)];
}

/** Basketball with the stats the wiki never recorded: those columns come in as null. */
export function basketballWithoutAssists(): Boxscore {
  const game = basketballGame();
  for (const side of game.sides) {
    for (const p of side.players) {
      if (p.basketball) {
        p.basketball = {
          ...p.basketball,
          assists: null,
          steals: null,
          blocks: null,
          turnovers: null,
          three_made: null,
          three_att: null,
        };
      }
    }
  }
  return game;
}

const SETS = [
  period("set", 1, 25, 16),
  period("set", 2, 16, 25),
  period("set", 3, 25, 21),
  period("set", 4, 24, 26),
  period("set", 5, 15, 12),
];

export const FIVE_SETS = SETS;

/** Page 32036: 3:1 in sets, then a golden set (15:12) outside the sets count. */
export const GOLDEN_SET = [
  period("set", 1, 20, 25),
  period("set", 2, 26, 24),
  period("set", 3, 25, 19),
  period("set", 4, 25, 21),
  period("golden_set", 1, 15, 12),
];

/** Page 37467: the match is lost 1:3, yet Maccabi wins the golden set 15:8. */
export const GOLDEN_SET_LOST = [
  period("set", 1, 19, 25),
  period("set", 2, 25, 21),
  period("set", 3, 17, 25),
  period("set", 4, 19, 25),
  period("golden_set", 1, 15, 8),
];

/** 3:2, points on Maccabi's side only (the 2022/23 shape); a duplicate-looking opponent. */
export function volleyballGame(periods: BoxscorePeriod[] = SETS): Boxscore {
  return build(
    "volleyball",
    VOLLEYBALL_NAMES,
    [
      { name: "גנדי סוקולוב", number: 18, points: 23 },
      { name: "ג׳יאנלוקה גראסו", number: 9, points: 14 },
      { name: "סאם בורגי", number: 3, points: 0 },
      { name: "יגור מוטורני", number: 4, played: false, points: 0 },
      { name: "גיא כהן", played: false, points: null },
    ],
    [
      { name: "פבל איוונוב", number: 7, points: null },
      { name: "אנונימי", placeholder: true, number: null, points: null },
    ],
    periods,
    [105, 100],
    ["גל גלילי", null],
  );
}
