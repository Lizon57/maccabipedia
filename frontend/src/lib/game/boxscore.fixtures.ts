// Football boxscore fixtures for the view-model tests (T15): built from short specs, with the
// fields the API computes (`counts_for`, `score_after`) filled the way `rules.py` does.
import type { Boxscore, FootballEvent, TeamSide } from "../api/types";

export type PlayerSpec = {
  name: string;
  number?: number | null;
  starter?: boolean | null;
  goalkeeper?: boolean;
  captain?: boolean;
  placeholder?: boolean;
};

export type EventSpec = {
  side: TeamSide;
  /** The player's name on that side. */
  who: string;
  event: FootballEvent["event"];
  minute: number | null;
  how?: FootballEvent["how"];
};

const other = (side: TeamSide): TeamSide => (side === "maccabi" ? "opponent" : "maccabi");

export function mkBoxscore(spec: {
  maccabi: PlayerSpec[];
  opponent: PlayerSpec[];
  events: EventSpec[];
  extraTime?: boolean | null;
  coaches?: { maccabi?: string | null; opponent?: string | null };
}): Boxscore {
  let personId = 1;
  const side = (s: TeamSide, players: PlayerSpec[]) => ({
    side: s,
    team_name: s === "maccabi" ? "מכבי תל אביב" : "הפועל תל אביב",
    coach:
      spec.coaches?.[s] === undefined || spec.coaches[s] === null
        ? null
        : { id: personId++, name: spec.coaches[s] as string, placeholder: false, has_page: false },
    total_points: null,
    players: players.map((p, i) => ({
      line: i + 1,
      person: {
        id: personId++,
        name: p.name,
        placeholder: p.placeholder ?? false,
        has_page: false,
      },
      number: p.number ?? null,
      starter: p.starter ?? null,
      captain: p.captain ?? false,
      goalkeeper: p.goalkeeper ?? false,
      played: null,
      basketball: null,
      points: null,
    })),
  });
  const maccabi = side("maccabi", spec.maccabi);
  const opponent = side("opponent", spec.opponent);
  const lineOf = (s: TeamSide, who: string): number => {
    const found = (s === "maccabi" ? maccabi : opponent).players.find((p) => p.person.name === who);
    if (!found) throw new Error(`fixture: no ${s} player named ${who}`);
    return found.line;
  };
  const events: FootballEvent[] = spec.events.map((e) => ({
    line: lineOf(e.side, e.who),
    side: e.side,
    event: e.event,
    how: e.how ?? null,
    minute: e.minute,
    counts_for: e.event === "goal" ? (e.how === "own_goal" ? other(e.side) : e.side) : null,
    score_after: null,
  }));
  // score_after only when every goal has a minute (the API's rule; the played-score check is
  // the backend's).
  const goals = events.filter((e) => e.event === "goal");
  if (goals.every((g) => g.minute !== null)) {
    const order = goals
      .map((g, i) => ({ g, i }))
      .sort((a, b) => (a.g.minute as number) - (b.g.minute as number) || a.i - b.i);
    let m = 0;
    let o = 0;
    for (const { g } of order) {
      if (g.counts_for === "maccabi") m++;
      else o++;
      g.score_after = { maccabi: m, opponent: o };
    }
  }
  const max = Math.max(0, ...events.map((e) => e.minute ?? 0));
  return {
    sides: [maccabi, opponent],
    periods: [],
    events,
    extra_time: spec.extraTime ?? max > 100,
  };
}

const ELEVEN = (prefix: string): PlayerSpec[] =>
  Array.from({ length: 11 }, (_, i) => ({
    name: `${prefix}${i + 1} ${prefix}${i + 1}כ`,
    number: i + 1,
    starter: true,
    goalkeeper: i === 0,
  }));

export const NAMES = { maccabi: "מכבי תל אביב", opponent: "הפועל תל אביב" };

/** The derby 3:2 of the designs (27914). */
export function derby(): Boxscore {
  const maccabi: PlayerSpec[] = [
    { name: "דניאל פרץ", number: 1, starter: true, goalkeeper: true },
    { name: "דן גלזר", number: 6, starter: true, captain: true },
    { name: "סטיפה פריצה", number: 9, starter: true },
    { name: "דן ביטון", number: 10, starter: true },
    { name: "גבי קניקובסקי", number: 16, starter: true },
    { name: "עידן נחמיאס", number: 5, starter: true },
    { name: "אילון אלמוג", number: 29, starter: true },
    { name: "ג׳ורג׳ה יובאנוביץ׳", number: 99, starter: false },
    { name: "טל בן חיים (החלוץ)", number: 11, starter: false },
    { name: "שרן ייני", number: 21, starter: false },
    { name: "טננבאום", number: 12, starter: false, goalkeeper: true },
    { name: "בלטקסה", number: 3, starter: false },
  ];
  const opponent: PlayerSpec[] = [
    { name: "ארנסטאס שטקוס", number: 1, starter: true, goalkeeper: true },
    { name: "בן ביטון", number: 2, starter: true },
    { name: "אושר דוידה", number: 7, starter: true },
    { name: "שי אליאס", number: 19, starter: true },
    { name: "דן איינבינדר", number: 11, starter: true, captain: true },
    { name: "שי אייזן", number: 29, starter: false },
    { name: "שלומי אזולאי", number: 9, starter: true },
    { name: "שלומי אזולאי (החלוץ)", number: 8, starter: false },
  ];
  return mkBoxscore({
    maccabi,
    opponent,
    coaches: { maccabi: "ז׳ורז׳ פאר", opponent: null },
    events: [
      { side: "maccabi", who: "סטיפה פריצה", event: "goal", minute: 3 },
      { side: "maccabi", who: "דן ביטון", event: "assist", minute: 3 },
      { side: "opponent", who: "בן ביטון", event: "goal", minute: 26 },
      { side: "maccabi", who: "גבי קניקובסקי", event: "goal", minute: 50 },
      { side: "maccabi", who: "דן ביטון", event: "assist", minute: 50 },
      { side: "maccabi", who: "עידן נחמיאס", event: "yellow", minute: 49 },
      { side: "opponent", who: "אושר דוידה", event: "goal", minute: 67 },
      { side: "opponent", who: "שי אליאס", event: "yellow", minute: 63 },
      { side: "opponent", who: "שי אליאס", event: "sub_out", minute: 69 },
      { side: "opponent", who: "שי אייזן", event: "sub_in", minute: 69 },
      { side: "maccabi", who: "אילון אלמוג", event: "sub_out", minute: 56 },
      { side: "maccabi", who: "ג׳ורג׳ה יובאנוביץ׳", event: "sub_in", minute: 56 },
      { side: "maccabi", who: "ג׳ורג׳ה יובאנוביץ׳", event: "goal", minute: 93 },
      { side: "maccabi", who: "סטיפה פריצה", event: "sub_out", minute: 87 },
      { side: "maccabi", who: "טל בן חיים (החלוץ)", event: "sub_in", minute: 87 },
    ],
  });
}

/** A busy game: seven goals for one side, several in the same or neighbouring minutes. */
export function busy(
  side: TeamSide = "maccabi",
  minutes = [5, 12, 13, 30, 31, 44, 44, 45, 46, 47, 90],
): Boxscore {
  const players = Array.from({ length: minutes.length }, (_, i) => ({
    name: `שחקן${i + 1} שם${"אבגדהוזחטיכלמנ"[i % 14]}${"ק".repeat(i % 4)}`,
    number: i + 1,
    starter: i < 11,
  }));
  return mkBoxscore({
    maccabi: side === "maccabi" ? players : ELEVEN("מ"),
    opponent: side === "opponent" ? players : ELEVEN("י"),
    events: minutes.map((m, i) => ({
      side,
      who: (players[i] as PlayerSpec).name,
      event: "goal" as const,
      minute: m,
      how: i === 2 ? ("penalty" as const) : null,
    })),
  });
}

/** Extra time: goals at 91, 105 and 119, a card in the extra period. */
export function extraTime(): Boxscore {
  return mkBoxscore({
    maccabi: ELEVEN("מ"),
    opponent: ELEVEN("י"),
    events: [
      { side: "maccabi", who: "מ9 מ9כ", event: "goal", minute: 20 },
      { side: "opponent", who: "י9 י9כ", event: "goal", minute: 91 },
      { side: "maccabi", who: "מ10 מ10כ", event: "goal", minute: 105 },
      { side: "opponent", who: "י10 י10כ", event: "goal", minute: 119, how: "penalty" },
      { side: "opponent", who: "י3 י3כ", event: "yellow", minute: 110 },
    ],
  });
}

/** 1993/94: some goals and a card without a minute. */
export function unknownMinutes(): Boxscore {
  return mkBoxscore({
    maccabi: ELEVEN("מ"),
    opponent: ELEVEN("י"),
    events: [
      { side: "maccabi", who: "מ9 מ9כ", event: "goal", minute: 20 },
      { side: "opponent", who: "י9 י9כ", event: "goal", minute: null },
      { side: "maccabi", who: "מ10 מ10כ", event: "goal", minute: null },
      { side: "maccabi", who: "מ8 מ8כ", event: "goal", minute: null },
      { side: "maccabi", who: "מ4 מ4כ", event: "yellow", minute: null },
      { side: "opponent", who: "י4 י4כ", event: "yellow", minute: 33 },
    ],
  });
}

/** A red card, and a second yellow (the player's own yellow before it). */
export function cardsGame(): Boxscore {
  return mkBoxscore({
    maccabi: ELEVEN("מ"),
    opponent: ELEVEN("י"),
    events: [
      { side: "maccabi", who: "מ9 מ9כ", event: "goal", minute: 10 },
      { side: "maccabi", who: "מ5 מ5כ", event: "yellow", minute: 30 },
      { side: "maccabi", who: "מ5 מ5כ", event: "second_yellow", minute: 70 },
      { side: "opponent", who: "י2 י2כ", event: "red", minute: 80 },
    ],
  });
}

/** A 1976/77 team: nobody has a shirt number. */
export function noNumbers(): Boxscore {
  const strip = (ps: PlayerSpec[]) => ps.map((p) => ({ ...p, number: null }));
  return mkBoxscore({
    maccabi: strip(ELEVEN("מ")),
    opponent: strip(ELEVEN("י")),
    events: [{ side: "maccabi", who: "מ9 מ9כ", event: "goal", minute: 10 }],
  });
}
