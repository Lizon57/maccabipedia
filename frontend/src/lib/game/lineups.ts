// The football lineup tables "הרכבים" as data (T15): per team the starters, the substitutes who
// came on (tinted), the bench line and the coach, with each player's events.
import type { Boxscore, BoxscoreSide, FootballEvent, PlayerLine, TeamSide } from "../api/types";
import { playerHref } from "../routes";
import { shortNames, spaceBeforeParen, surname } from "./names";

export type LineupEventKind =
  "goal" | "assist" | "yellow-card" | "second-yellow" | "red-card" | "sub-out" | "sub-in";

export type LineupEvent = {
  /** Unique within the game (the event's position in the boxscore). */
  key: number;
  kind: LineupEventKind;
  /** "הוחלף" style accessible name of the icon. */
  label: string;
  minute: number | null;
  /** "49′", or "*" when the minute is unknown. */
  minuteText: string;
  /** "(פנדל)" or "(עצמי)" after a goal. */
  suffix: string | null;
};

export type LineupRow = {
  line: number;
  name: string;
  /** His player page, or null (off, or he has none): the name stays plain text. */
  href: string | null;
  /** The wiki's stand-in for an unknown player: show "לא ידוע", muted. */
  placeholder: boolean;
  number: number | null;
  goalkeeper: boolean;
  captain: boolean;
  /** Came on from the bench (tinted). */
  substitute: boolean;
  events: LineupEvent[];
};

/** A bench player: the linked name, then what follows it ("(שוער)", "(בישול 30′)"). */
export type BenchItem = { name: string; after: string | null; href: string | null };

export type LineupSide = {
  side: TeamSide;
  teamName: string;
  /** False when nobody on the team has a known shirt number: no מס׳ column. */
  showNumbers: boolean;
  rows: LineupRow[];
  /** The bench line as parts ("בלטקסה", then "(שוער)"), so a name can be a link; empty with nobody on the bench. */
  benchItems: BenchItem[];
  /** The coach's name; null shows "לא ידוע". */
  coach: string | null;
  hasUnknownMinute: boolean;
};

const EVENT_KIND: Record<FootballEvent["event"], { kind: LineupEventKind; label: string }> = {
  goal: { kind: "goal", label: "שער" },
  assist: { kind: "assist", label: "בישול" },
  yellow: { kind: "yellow-card", label: "כרטיס צהוב" },
  second_yellow: { kind: "second-yellow", label: "כרטיס צהוב שני" },
  red: { kind: "red-card", label: "כרטיס אדום" },
  sub_out: { kind: "sub-out", label: "הוחלף" },
  sub_in: { kind: "sub-in", label: "נכנס" },
};

function eventOf(e: FootballEvent, key: number): LineupEvent {
  const { kind, label } = EVENT_KIND[e.event];
  const suffix =
    e.event === "goal"
      ? e.how === "penalty"
        ? "(פנדל)"
        : e.how === "own_goal"
          ? "(עצמי)"
          : null
      : null;
  return {
    key,
    kind,
    label,
    minute: e.minute,
    minuteText: e.minute === null ? "*" : `${e.minute}′`,
    suffix,
  };
}

/** Goalkeeper first, then by shirt number; players with no number after them, in the wiki's order. */
function byShirt(rows: LineupRow[]): LineupRow[] {
  return rows
    .map((row, i) => ({ row, i }))
    .sort(
      (a, b) =>
        Number(b.row.goalkeeper) - Number(a.row.goalkeeper) ||
        (a.row.number ?? 1e9) - (b.row.number ?? 1e9) ||
        a.i - b.i,
    )
    .map((x) => x.row);
}

/** By minute, unknown last; ties keep the wiki's order. */
function byMinute<T extends { minute: number | null }>(list: T[]): T[] {
  return list
    .map((x, i) => ({ x, i }))
    .sort((a, b) => (a.x.minute ?? 1e9) - (b.x.minute ?? 1e9) || a.i - b.i)
    .map((y) => y.x);
}

function lineupSide(
  side: BoxscoreSide,
  events: FootballEvent[],
  shortOf: (name: string) => string,
): LineupSide {
  const mine = events.map((e, i) => ({ e, i })).filter((x) => x.e.side === side.side);
  const eventsOf = (p: PlayerLine) =>
    byMinute(mine.filter((x) => x.e.line === p.line).map((x) => eventOf(x.e, x.i)));

  const bench: PlayerLine[] = [];
  const starters: LineupRow[] = [];
  const unflagged: LineupRow[] = [];
  const subs: LineupRow[] = [];
  for (const p of side.players) {
    const evs = eventsOf(p);
    const row: LineupRow = {
      line: p.line,
      name: p.person.placeholder ? "" : spaceBeforeParen(p.person.name),
      href: playerHref(p.person),
      placeholder: p.person.placeholder,
      number: p.number,
      goalkeeper: p.goalkeeper === true,
      captain: p.captain,
      substitute: false,
      events: evs,
    };
    // Tinted only with a sub_in. A starter of null (a player the wiki has only event rows for) is
    // shown untinted with his events; the bench line is the players flagged false who did not come on.
    const cameOn = evs.some((e) => e.kind === "sub-in");
    if (p.starter !== true && cameOn) subs.push({ ...row, substitute: true });
    else if (p.starter === false) bench.push(p);
    else if (p.starter === true) starters.push(row);
    else unflagged.push(row);
  }
  const subIn = (r: LineupRow) => r.events.find((e) => e.kind === "sub-in")?.minute ?? null;
  const rows = [
    ...byShirt(starters),
    ...byShirt(unflagged),
    ...byMinute(subs.map((r) => ({ row: r, minute: subIn(r) }))).map((x) => x.row),
  ];

  // A bench player who never came on but has a goal, an assist or a card has it, with its minute,
  // after his name, so everything the timeline shows is also here as text.
  const benchItems = bench.map((p): BenchItem => {
    const name = p.person.placeholder ? "לא ידוע" : shortOf(p.person.name);
    const shown = eventsOf(p)
      .filter((e) => e.kind !== "sub-in" && e.kind !== "sub-out")
      .map((e) => `${e.label} ${e.minuteText}${e.suffix ? ` ${e.suffix}` : ""}`);
    const notes = [...(p.goalkeeper ? ["שוער"] : []), ...shown];
    return {
      name,
      after: notes.length ? `(${notes.join(", ")})` : null,
      href: p.person.placeholder ? null : playerHref(p.person),
    };
  });

  return {
    side: side.side,
    teamName: side.team_name,
    showNumbers: side.players.some((p) => p.number !== null),
    rows,
    benchItems,
    coach: side.coach && !side.coach.placeholder ? side.coach.name : null,
    hasUnknownMinute: rows.some((r) => r.events.some((e) => e.minute === null)),
  };
}

/** The tables of both teams (Maccabi first), only for a team with players. */
export function buildLineups(boxscore: Boxscore): LineupSide[] {
  // A bench surname is short only when no other player of the game (either team) shares it.
  const names = boxscore.sides.flatMap((s) =>
    s.players.filter((p) => !p.person.placeholder).map((p) => p.person.name),
  );
  const short = shortNames(names);
  const shortByName = new Map(names.map((n, i) => [n, short[i] as string]));
  const shortOf = (name: string) => shortByName.get(name) ?? surname(name);
  return boxscore.sides
    .filter((s) => s.players.length > 0)
    .map((s) => lineupSide(s, boxscore.events, shortOf));
}
