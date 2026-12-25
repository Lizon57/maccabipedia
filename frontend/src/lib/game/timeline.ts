// The football timeline "מהלך המשחק" as data (T15): turns a game's events into the model the
// component draws (labels, stems, marks, segments, ticks). Pure and server-side, so the page and
// the tests share it. The geometry (where labels and marks go) is in `timeline-layout.ts`.
import type { Boxscore, FootballEvent, PlayerLine, TeamSide } from "../api/types";
import { scoreText } from "../format";
import { UNKNOWN } from "../labels";
import { type LabelShape, labelWidth } from "./label-metrics";
import { shortNames } from "./names";
import {
  AXIS_H,
  BAR_H,
  type Box,
  type EventCard,
  type Hang,
  LABEL_H,
  LABEL_H_ASSIST,
  laneHeight,
  layoutLane,
  MARK_CLEAR,
  MARK_GAP,
  MARK_H,
  type MarkIcon,
  markWidth,
  type Pending,
  placeSide,
  REF_WIDTH,
  ROW_GAP,
  rowHeights,
  STEM_SPACING,
  STEM_W,
  TOP_PAD,
  type Wall,
  ZONE_SHARE,
} from "./timeline-layout";

export type TimelineLabel = {
  key: string;
  side: TeamSide;
  name: string;
  /** "(עצמי)" or "(פנדל)". */
  suffix: string | null;
  /** Who gave the assist (short name), when the game's events tell. */
  assist: string | null;
  /** "93′", or "*" when the minute is unknown. */
  minuteText: string;
  /** "2:1", Maccabi first; null when the score after the goal cannot be trusted. */
  chip: string | null;
  hang: Hang;
  inset: number;
  /** 0 is the outermost row. */
  row: number;
  /** The stem's x in px of the reference width, and its percent. */
  stemX: number;
  at: number;
  /** The goal's minute, or its place in the wiki's list for a `*` goal; `zone` tells which. */
  order: number;
  zone: boolean;
  /** The label's box (estimated width) and its stem segment, y from the strip's top. */
  box: Box;
  stem: { x: number; top: number; bottom: number };
  /** Stem length from the label to the bar. */
  stemLength: number;
  /** Label top in px from the strip's top (up) or from the bar's bottom (down), as drawn. */
  top: number;
  card: EventCard;
  /** The whole goal in words, for screen readers. */
  spoken: string;
};

export type TimelineMark = {
  key: string;
  side: TeamSide;
  /** The minute (or, in the `*` zone, the wiki's position) the marks are kept in order by. */
  order: number;
  zone: boolean;
  /** True when its stretch between two walls was too narrow for the full spacing. */
  tight: boolean;
  /** Percent of the reference width and top in px from the strip's top. */
  at: number;
  top: number;
  icons: MarkIcon[];
  card: EventCard;
  /** The cards and substitutions of that minute in words, for screen readers. */
  spoken: string;
};

export type Segment = { at: number; length: number; tone: "lead" | "behind" };
export type Tick = {
  at: number;
  text: string;
  kind: "main" | "half" | "extra" | "phone" | "unknown";
  /** The edge the text sits on: the bar's two ends keep their text inside it. */
  align: "start" | "center" | "end";
};

export type TimelineModel = {
  width: number;
  /** Extra px past the bar's end that some labels need (0 almost always). */
  overflow: number;
  height: number;
  barTop: number;
  barBottom: number;
  /** Where the bar ends, percent of the plot: the span, never into the `*` zone. */
  barEnd: number;
  /** The names beside the bar (desktop) and above/below it (phone line). */
  maccabiName: string;
  opponentName: string;
  maccabiNameTop: number;
  opponentNameTop: number;
  span: number;
  extraTime: boolean;
  labels: TimelineLabel[];
  marks: TimelineMark[];
  segments: Segment[];
  ticks: Tick[];
  /** Percent positions of the dashed lines. */
  halftimeAt: number;
  extraTimeAt: number | null;
  /** True when lead colours, lead legend and score chips can be trusted. */
  lead: boolean;
  hasUnknownMinute: boolean;
  legend: { red: boolean; assist: boolean };
};

const MARK_ICONS_ORDER: MarkIcon[] = ["yellow-card", "second-yellow", "red-card", "sub-swap"];

const CARD_EVENTS = new Set(["yellow", "second_yellow", "red"]);
const SUB_EVENTS = new Set(["sub_in", "sub_out"]);

type Ev = { e: FootballEvent; index: number; player: PlayerLine | undefined };

function minuteString(minute: number | null): string {
  return minute === null ? "*" : `${minute}′`;
}

/** The text a goal's button shows, in its order (name, suffix, minute, score, assist). The button's
 * name starts with it, so a voice command that says what is on the screen works (WCAG 2.5.3); a
 * `*` minute is a sign, not text. The score is said here, so the sentence after it leaves it out. */
function visibleText(p: {
  name: string;
  suffix: string | null;
  minuteText: string;
  chip: string | null;
  assist: string | null;
}): string {
  return [p.name, p.suffix, p.minuteText === "*" ? null : p.minuteText, p.chip, p.assist]
    .filter((part) => part !== null)
    .join(" ");
}

const CARD_TITLE: Record<string, string> = {
  yellow: "כרטיס צהוב",
  second_yellow: "כרטיס צהוב שני",
  red: "כרטיס אדום",
};

const HOW_NOTE = {
  own_goal: "עצמי",
  penalty: "פנדל",
  header: "נגיחה",
  free_kick: "בעיטה חופשית",
} as const satisfies Record<NonNullable<FootballEvent["how"]>, string>;

/**
 * The timeline, or null when no goal or card has a known minute (the lineup tables still show
 * everything). `names` are the two team names (Maccabi first).
 */
export function buildTimeline(
  boxscore: Boxscore,
  names: { maccabi: string; opponent: string },
): TimelineModel | null {
  const playerOf = (side: TeamSide, line: number): PlayerLine | undefined =>
    boxscore.sides.find((s) => s.side === side)?.players.find((p) => p.line === line);

  const allPlayers = boxscore.sides.flatMap((s) => s.players.map((p) => ({ side: s.side, p })));
  const short = shortNames(allPlayers.map((x) => x.p.person.name));
  const shortOf = new Map(allPlayers.map((x, i) => [`${x.side}:${x.p.line}`, short[i] as string]));
  const nameOf = (side: TeamSide, line: number): string => {
    const player = playerOf(side, line);
    if (!player || player.person.placeholder) return UNKNOWN;
    return shortOf.get(`${side}:${line}`) ?? player.person.name;
  };

  const fullNameOf = (side: TeamSide, line: number): string => {
    const player = playerOf(side, line);
    return !player || player.person.placeholder ? UNKNOWN : player.person.name;
  };

  const events: Ev[] = boxscore.events.map((e, index) => ({
    e,
    index,
    player: playerOf(e.side, e.line),
  }));
  const goals = events.filter((x) => x.e.event === "goal");
  const cards = events.filter((x) => CARD_EVENTS.has(x.e.event));
  const subs = events.filter((x) => SUB_EVENTS.has(x.e.event));
  // The wiki does not tie an assist to its goal: they belong together when they are the only ones of
  // the team in that minute.
  const assistOf = (goal: Ev): Ev | null => {
    if (goal.e.minute === null || goal.e.how === "own_goal") return null;
    const same = (x: Ev) => x.e.side === goal.e.side && x.e.minute === goal.e.minute;
    const assists = events.filter((x) => x.e.event === "assist" && same(x));
    const assist = assists[0];
    if (!assist || assists.length > 1 || goals.filter(same).length > 1) return null;
    return assist.player?.person.placeholder ? null : assist;
  };
  if (![...goals, ...cards].some((x) => x.e.minute !== null)) return null;

  // ---- span: 95, 100 or 120 (extra time)
  const known = events.map((x) => x.e.minute).filter((m): m is number => m !== null);
  const maxMinute = Math.max(...known);
  const extraTime = boxscore.extra_time === true;
  const span = extraTime ? Math.max(120, maxMinute) : maxMinute > 95 ? 100 : 95;

  const unknownItems = [...goals, ...cards]
    .filter((x) => x.e.minute === null)
    .sort((a, b) => a.index - b.index);
  const zone = unknownItems.length > 0;
  const knownWidth = REF_WIDTH * (zone ? 1 - ZONE_SHARE : 1);
  const xOfMinute = (m: number) => (Math.min(m, span) / span) * knownWidth;
  const zoneSlot = new Map(
    unknownItems.map((x, i) => [
      x.index,
      knownWidth + ((i + 0.5) / unknownItems.length) * (REF_WIDTH - knownWidth),
    ]),
  );
  const xOf = (x: Ev): number =>
    x.e.minute === null ? (zoneSlot.get(x.index) as number) : xOfMinute(x.e.minute);
  const pct = (px: number) => Math.round((px / REF_WIDTH) * 10000) / 100;

  // ---- score chips and lead colours need every goal's score_after
  const lead =
    goals.length > 0 && goals.every((x) => x.e.score_after !== null && x.e.minute !== null);

  // ---- goal labels
  const sideOfGoal = (x: Ev): TeamSide => x.e.counts_for ?? x.e.side;
  const pendingBySide: Record<TeamSide, Pending[]> = { maccabi: [], opponent: [] };
  for (const x of [...goals].sort((a, b) => xOf(a) - xOf(b) || a.index - b.index)) {
    const side = sideOfGoal(x);
    const list = pendingBySide[side];
    const prev = list[list.length - 1];
    const stemX = Math.max(xOf(x), prev ? prev.stemX + STEM_SPACING : 0);
    const name = nameOf(x.e.side, x.e.line);
    const suffix = x.e.how === "own_goal" ? "(עצמי)" : x.e.how === "penalty" ? "(פנדל)" : null;
    const given = assistOf(x);
    const assist = given ? nameOf(given.e.side, given.e.line) : null;
    const minuteText = minuteString(x.e.minute);
    const chip = lead && x.e.score_after ? scoreText(x.e.score_after) : null;
    const shape: LabelShape = {
      nameLength: name.length,
      suffix: x.e.how === "own_goal" ? "own_goal" : x.e.how === "penalty" ? "penalty" : null,
      assistLength: assist?.length ?? null,
      minuteDigits: minuteText.replace("′", "").length,
      chipDigits: chip ? chip.replace(":", "").length : null,
    };
    list.push({
      key: `goal-${x.index}`,
      side,
      name,
      suffix,
      assist,
      minuteText,
      chip,
      card: {
        minuteText,
        score: chip,
        rows: [
          {
            icon: "goal",
            text: fullNameOf(x.e.side, x.e.line),
            note: x.e.how ? HOW_NOTE[x.e.how] : "",
          },
          ...(given
            ? [
                {
                  icon: "assist" as const,
                  text: fullNameOf(given.e.side, given.e.line),
                  note: "בישול",
                },
              ]
            : []),
        ],
      },
      order: x.e.minute ?? x.index,
      zone: x.e.minute === null,
      stemX,
      width: labelWidth(shape),
      height: assist === null ? LABEL_H : LABEL_H_ASSIST,
    });
  }
  const up = placeSide(pendingBySide.maccabi, REF_WIDTH);
  const down = placeSide(pendingBySide.opponent, REF_WIDTH);
  // Anything that did not fit inside the bar's end widens the strip.
  const overflow = Math.ceil(
    Math.max(0, ...[...up.placed, ...down.placed].map((q) => q.right - REF_WIDTH - STEM_W / 2)),
  );

  const upHeights = rowHeights(up);
  const downHeights = rowHeights(down);
  const laneUp = laneHeight(upHeights);
  const laneDown = laneHeight(downHeights);
  const barTop = TOP_PAD + laneUp;
  const barBottom = barTop + BAR_H;
  const height = barBottom + laneDown + 8 + AXIS_H;

  const minuteWords = (minute: number | null) =>
    minute === null ? "דקה לא ידועה" : `דקה ${minute}`;
  const spokenOf = new Map(
    goals.map((x) => {
      const how = x.e.how === "own_goal" ? " (עצמי)" : x.e.how === "penalty" ? " (פנדל)" : "";
      const team = names[sideOfGoal(x)];
      const given = assistOf(x);
      const assist = given ? `, בישול: ${fullNameOf(given.e.side, given.e.line)}` : "";
      const scorer = fullNameOf(x.e.side, x.e.line);
      return [
        `goal-${x.index}`,
        `${minuteWords(x.e.minute)}, שער ל${team}: ${scorer}${how}${assist}`,
      ];
    }),
  );

  const labels: TimelineLabel[] = [];
  for (const [side, set, heights] of [
    ["maccabi", up, upHeights],
    ["opponent", down, downHeights],
  ] as const) {
    for (const q of set.placed) {
      const isUp = side === "maccabi";
      // Row 0 is the outermost: the top of the strip (up) or the bottom of the lane (down). A label
      // lower than its row stands at the row's edge nearest the bar.
      const toBar = heights.slice(0, q.row + 1).reduce((sum, h) => sum + h + ROW_GAP, -ROW_GAP);
      const top = isUp ? TOP_PAD + toBar - q.p.height : barBottom + laneDown - toBar;
      const bottom = top + q.p.height;
      const stem = isUp
        ? { x: q.p.stemX, top: bottom, bottom: barTop }
        : { x: q.p.stemX, top: barBottom, bottom: top };
      labels.push({
        key: q.p.key,
        side,
        name: q.p.name,
        suffix: q.p.suffix,
        assist: q.p.assist,
        card: q.p.card,
        minuteText: q.p.minuteText,
        chip: q.p.chip,
        order: q.p.order,
        zone: q.p.zone,
        hang: q.hang,
        inset: q.inset,
        spoken: `${visibleText(q.p)}, ${spokenOf.get(q.p.key) ?? ""}`,
        row: q.row,
        stemX: q.p.stemX,
        at: pct(q.p.stemX),
        box: { left: q.left, right: q.right, top, bottom },
        stem,
        stemLength: stem.bottom - stem.top,
        top,
      });
    }
  }

  // ---- bar colours: yellow while Maccabi leads, navy while behind, track gray when level
  const segments: Segment[] = [];
  if (lead) {
    const ordered = goals
      .map((x) => ({ x: xOfMinute(x.e.minute as number), s: x.e.score_after, i: x.index }))
      .sort((a, b) => a.x - b.x || a.i - b.i);
    for (let i = 0; i < ordered.length; i++) {
      const g = ordered[i];
      if (!g?.s) continue;
      const end = ordered[i + 1]?.x ?? knownWidth;
      if (end <= g.x || g.s.maccabi === g.s.opponent) continue;
      segments.push({
        at: pct(g.x),
        length: pct(end - g.x),
        tone: g.s.maccabi > g.s.opponent ? "lead" : "behind",
      });
    }
  }

  // ---- marks: cards and substitutions, grouped by side and minute
  const marksTop = (side: TeamSide) =>
    side === "maccabi" ? barTop - MARK_H - MARK_GAP : barBottom + MARK_GAP;
  type Group = {
    side: TeamSide;
    x: number;
    order: number;
    zone: boolean;
    icons: Set<MarkIcon>;
    card: EventCard;
    key: string;
  };
  const groups = new Map<string, Group>();
  const group = (side: TeamSide, key: string, x: number, order: number, zone: boolean): Group => {
    const g = groups.get(key) ?? {
      side,
      x,
      order,
      zone,
      icons: new Set<MarkIcon>(),
      card: { minuteText: minuteString(zone ? null : order), score: null, rows: [] },
      key,
    };
    groups.set(key, g);
    return g;
  };
  for (const c of cards) {
    const icon: MarkIcon =
      c.e.event === "red"
        ? "red-card"
        : c.e.event === "second_yellow"
          ? "second-yellow"
          : "yellow-card";
    const key = c.e.minute === null ? `u-${c.index}` : `${c.e.side}-${c.e.minute}`;
    const g = group(c.e.side, key, xOf(c), c.e.minute ?? c.index, c.e.minute === null);
    g.icons.add(icon);
    g.card.rows.push({
      icon,
      text: fullNameOf(c.e.side, c.e.line),
      note: CARD_TITLE[c.e.event] ?? "",
    });
  }
  const subMinutes = new Set(
    subs.filter((x) => x.e.minute !== null).map((x) => `${x.e.side}-${x.e.minute}`),
  );
  for (const key of subMinutes) {
    const here = subs.filter((x) => `${x.e.side}-${x.e.minute}` === key);
    const first = here[0] as Ev;
    const namesOf = (event: "sub_in" | "sub_out") =>
      here.filter((x) => x.e.event === event).map((x) => fullNameOf(x.e.side, x.e.line));
    const g = group(
      first.e.side,
      key,
      xOfMinute(first.e.minute as number),
      first.e.minute as number,
      false,
    );
    g.icons.add("sub-swap");
    const [ins, outs] = [namesOf("sub_in"), namesOf("sub_out")];
    if (ins.length)
      g.card.rows.push({
        icon: "sub-in",
        text: ins.join(", "),
        note: ins.length > 1 ? "נכנסו" : "נכנס",
      });
    if (outs.length)
      g.card.rows.push({
        icon: "sub-out",
        text: outs.join(", "),
        note: outs.length > 1 ? "יצאו" : "יצא",
      });
  }
  const wallsOf = (side: TeamSide, zone: boolean): Wall[] => {
    const stems = (side === "maccabi" ? up : down).placed
      .filter((q) => q.p.zone === zone)
      .map((q) => ({ order: q.p.order, x: q.p.stemX, half: STEM_W / 2 + MARK_CLEAR }));
    if (zone) return stems;
    const lines = [{ order: 45.5, x: xOfMinute(45), half: MARK_CLEAR }];
    if (extraTime) lines.push({ order: 90.5, x: xOfMinute(90), half: MARK_CLEAR });
    return [...stems, ...lines];
  };
  const all = [...groups.values()];
  const placedOf = new Map<Group, { x: number; tight: boolean }>();
  for (const side of ["maccabi", "opponent"] as const) {
    for (const zone of [false, true]) {
      const mine = all.filter((g) => g.side === side && g.zone === zone);
      if (mine.length === 0) continue;
      const result = layoutLane(
        mine.map((g) => ({
          order: g.order,
          want: g.x,
          width: markWidth(MARK_ICONS_ORDER.filter((i) => g.icons.has(i))),
        })),
        wallsOf(side, zone),
        zone ? knownWidth : 0,
        zone ? REF_WIDTH : knownWidth,
      );
      for (const [i, g] of mine.entries())
        placedOf.set(g, result[i] as { x: number; tight: boolean });
    }
  }
  const marks: TimelineMark[] = all.map((g) => {
    const placed = placedOf.get(g) as { x: number; tight: boolean };
    return {
      key: g.key,
      side: g.side,
      order: g.order,
      zone: g.zone,
      tight: placed.tight,
      at: pct(placed.x),
      top: marksTop(g.side),
      icons: MARK_ICONS_ORDER.filter((i) => g.icons.has(i)),
      card: g.card,
      spoken: `${minuteWords(g.card.minuteText === "*" ? null : g.order)}, ${names[g.side]}: ${g.card.rows
        .map((row) => `${row.text} ${row.note}`)
        .join(", ")}`,
    };
  });

  // ---- axis
  const ticks: Tick[] = [{ at: 0, text: "0′", kind: "main", align: "start" }];
  ticks.push({ at: pct(xOfMinute(45)), text: "מחצית", kind: "half", align: "center" });
  ticks.push(
    extraTime
      ? { at: pct(xOfMinute(90)), text: "הארכה", kind: "extra", align: "center" }
      : { at: pct(xOfMinute(90)), text: "90′", kind: "main", align: "center" },
  );
  if (extraTime)
    ticks.push({ at: pct(xOfMinute(span)), text: `${span}′`, kind: "main", align: "end" });
  const phoneMinutes = [15, 30, 60, 75, ...(extraTime ? [105] : [])];
  for (const m of phoneMinutes)
    ticks.push({ at: pct(xOfMinute(m)), text: `${m}′`, kind: "phone", align: "center" });
  if (zone)
    ticks.push({
      at: pct(knownWidth + (REF_WIDTH - knownWidth) / 2),
      text: "*",
      kind: "unknown",
      align: "center",
    });

  return {
    width: REF_WIDTH,
    overflow,
    height,
    barTop,
    barBottom,
    barEnd: pct(knownWidth),
    maccabiName: names.maccabi,
    opponentName: names.opponent,
    maccabiNameTop: Math.max(0, barTop - 36),
    opponentNameTop: barBottom + 16,
    span,
    extraTime,
    labels,
    marks,
    segments,
    ticks,
    halftimeAt: pct(xOfMinute(45)),
    extraTimeAt: extraTime ? pct(xOfMinute(90)) : null,
    lead,
    hasUnknownMinute: unknownItems.length > 0,
    legend: {
      red: events.some((x) => x.e.event === "red" || x.e.event === "second_yellow"),
      assist: labels.some((l) => l.assist !== null),
    },
  };
}
