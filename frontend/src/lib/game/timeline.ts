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
  type Hang,
  LABEL_H,
  type LaneItem,
  laneHeight,
  layoutLane,
  MARK_CLEAR,
  MARK_GAP,
  MARK_H,
  MARK_ZONE,
  type MarkIcon,
  markWidth,
  type Pending,
  placeSide,
  REF_WIDTH,
  ROW_PITCH,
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
  /** "93′", or "*" when the minute is unknown. */
  minuteText: string;
  /** "2:1", Maccabi first; null when the score after the goal cannot be trusted. */
  chip: string | null;
  hang: Hang;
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
  title: string;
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
  legend: { red: boolean };
  /** The goals in order, for screen readers. */
  goalsText: string[];
};

const MARK_ICONS_ORDER: MarkIcon[] = ["yellow-card", "second-yellow", "red-card", "sub-swap"];

const CARD_EVENTS = new Set(["yellow", "second_yellow", "red"]);
const SUB_EVENTS = new Set(["sub_in", "sub_out"]);

type Ev = { e: FootballEvent; index: number; player: PlayerLine | undefined };

function minuteString(minute: number | null): string {
  return minute === null ? "*" : `${minute}′`;
}

const CARD_TITLE: Record<string, string> = {
  yellow: "כרטיס צהוב",
  second_yellow: "כרטיס צהוב שני",
  red: "כרטיס אדום",
};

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

  const events: Ev[] = boxscore.events.map((e, index) => ({
    e,
    index,
    player: playerOf(e.side, e.line),
  }));
  const goals = events.filter((x) => x.e.event === "goal");
  const cards = events.filter((x) => CARD_EVENTS.has(x.e.event));
  const subs = events.filter((x) => SUB_EVENTS.has(x.e.event));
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
    const minuteText = minuteString(x.e.minute);
    const chip = lead && x.e.score_after ? scoreText(x.e.score_after) : null;
    const shape: LabelShape = {
      nameLength: name.length,
      suffix: x.e.how === "own_goal" ? "own_goal" : x.e.how === "penalty" ? "penalty" : null,
      minuteDigits: minuteText.replace("′", "").length,
      chipDigits: chip ? chip.replace(":", "").length : null,
    };
    list.push({
      key: `goal-${x.index}`,
      side,
      name,
      suffix,
      minuteText,
      chip,
      order: x.e.minute ?? x.index,
      zone: x.e.minute === null,
      stemX,
      width: labelWidth(shape),
    });
  }
  const up = placeSide(pendingBySide.maccabi, REF_WIDTH);
  const down = placeSide(pendingBySide.opponent, REF_WIDTH);
  // Anything that did not fit inside the bar's end widens the strip.
  const overflow = Math.ceil(
    Math.max(0, ...[...up.placed, ...down.placed].map((q) => q.right - REF_WIDTH - STEM_W / 2)),
  );

  const laneUp = laneHeight(up.rows);
  const laneDown = laneHeight(down.rows);
  const barTop = TOP_PAD + laneUp;
  const barBottom = barTop + BAR_H;
  const height = barBottom + laneDown + 8 + AXIS_H;

  const labels: TimelineLabel[] = [];
  for (const [side, set] of [
    ["maccabi", up],
    ["opponent", down],
  ] as const) {
    for (const q of set.placed) {
      const isUp = side === "maccabi";
      // Row 0 is the outermost: the top of the strip (up) or the bottom of the lane (down).
      const top = isUp
        ? TOP_PAD + q.row * ROW_PITCH
        : barBottom + laneDown - LABEL_H - q.row * ROW_PITCH;
      const stem = isUp
        ? { x: q.p.stemX, top: top + LABEL_H, bottom: barTop }
        : { x: q.p.stemX, top: barBottom, bottom: top };
      labels.push({
        key: q.p.key,
        side,
        name: q.p.name,
        suffix: q.p.suffix,
        minuteText: q.p.minuteText,
        chip: q.p.chip,
        order: q.p.order,
        zone: q.p.zone,
        hang: q.hang,
        row: q.row,
        stemX: q.p.stemX,
        at: pct(q.p.stemX),
        box: { left: q.left, right: q.right, top, bottom: top + LABEL_H },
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
    titles: string[];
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
      titles: [],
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
    g.titles.push(
      `${minuteString(c.e.minute)} ${CARD_TITLE[c.e.event]}: ${nameOf(c.e.side, c.e.line)}`,
    );
  }
  const subMinutes = new Set(
    subs.filter((x) => x.e.minute !== null).map((x) => `${x.e.side}-${x.e.minute}`),
  );
  for (const key of subMinutes) {
    const here = subs.filter((x) => `${x.e.side}-${x.e.minute}` === key);
    const first = here[0] as Ev;
    const ins = here.filter((x) => x.e.event === "sub_in").map((x) => nameOf(x.e.side, x.e.line));
    const outs = here.filter((x) => x.e.event === "sub_out").map((x) => nameOf(x.e.side, x.e.line));
    const g = group(
      first.e.side,
      key,
      xOfMinute(first.e.minute as number),
      first.e.minute as number,
      false,
    );
    g.icons.add("sub-swap");
    const joined = (list: string[]) => list.join(" ו");
    const inText = ins.length ? `${joined(ins)} ${ins.length > 1 ? "נכנסו" : "נכנס"}` : "";
    const outText = outs.length ? `${joined(outs)} ${outs.length > 1 ? "יצאו" : "יצא"}` : "";
    g.titles.push(`${first.e.minute}′ ${[inText, outText].filter(Boolean).join(", ")}`);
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
      title: g.titles.join(" · "),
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

  // ---- screen readers: the goals in order
  const goalsText = [...goals]
    .sort((a, b) => (a.e.minute ?? 1e9) - (b.e.minute ?? 1e9) || a.index - b.index)
    .map((x) => {
      const side = sideOfGoal(x);
      const minute = x.e.minute === null ? "דקה לא ידועה" : `דקה ${x.e.minute}`;
      const how = x.e.how === "own_goal" ? " (עצמי)" : x.e.how === "penalty" ? " (פנדל)" : "";
      const score = lead && x.e.score_after ? `, ${scoreText(x.e.score_after)}` : "";
      const team = side === "maccabi" ? names.maccabi : names.opponent;
      return `${minute}: ${nameOf(x.e.side, x.e.line)}${how}, ${team}${score}`;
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
    maccabiNameTop: up.rows === 0 ? Math.max(0, barTop - 36) : 40,
    opponentNameTop: down.rows === 0 ? barBottom + 12 : barBottom + 38,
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
    legend: { red: events.some((x) => x.e.event === "red" || x.e.event === "second_yellow") },
    goalsText,
  };
}
