// The geometry of the football timeline (T15), with no knowledge of events: the constants, where
// goal labels go (rows and hangs around the stems) and where cards and substitutions go (a lane
// of marks laid out between walls). `timeline.ts` turns a game into these inputs and the model.
//
// Layout is computed once at a reference width (REF_WIDTH, 820px) with a conservative label width
// (`label-metrics.ts`). x is in px of the reference width; the components write it as `%`.
//
// Labels go above the bar for Maccabi goals and below for the opponent's. A label sits on a stem;
// it may hang toward earlier minutes (its box ends at the stem), centred, or toward later minutes
// (its box starts at the stem). Rows run from the outermost (row 0) toward the bar. In a row labels
// keep 12px apart, and no stem crosses a label: a label's own stem passes the rows between it and
// the bar, and the stems of outer-row labels pass its row.
//
// A goal stands next to the bar; one that comes close after it goes on top of it. Goals are few, so
// `placeSide` weighs whole arrangements (a beam search), not label by label: nothing past the bar's
// end if it can be helped, then the fewest rows, then the later goal on top.
import type { TeamSide } from "../api/types";

/** The card an event opens under the pointer: its minute, then a row per thing that happened. */
export type EventCard = {
  minuteText: string;
  /** The score after a goal, when it can be trusted. */
  score: string | null;
  rows: { icon: CardIcon; text: string; note: string }[];
};
export type CardIcon =
  "goal" | "assist" | "yellow-card" | "second-yellow" | "red-card" | "sub-in" | "sub-out";

export type MarkIcon = "yellow-card" | "red-card" | "second-yellow" | "sub-swap";

export const REF_WIDTH = 820;
/** The end zone for events with an unknown minute, as a share of the bar. */
export const ZONE_SHARE = 0.12;

export const LABEL_H = 30;
/** A label with the assist on a second line. */
export const LABEL_H_ASSIST = 44;
/** Rows are this far apart: the ball on a label's edge reaches into it. */
export const ROW_GAP = 10;
export const LABEL_GAP = 12;
export const STEM_W = 2;
/** A stem keeps this clear of a label it passes. */
export const STEM_CLEAR = 3;
/** Stems of one side are at least this far apart (a nudge only where minutes are crowded). */
export const STEM_SPACING = 6;
export const TOP_PAD = 12;
export const MARK_ZONE = 34;
export const BAR_H = 12;
export const AXIS_H = 26;
export const MARK_H = 17;
export const MARK_GAP = 7;
/** Drawn widths of the mark icons (px) and the gap between icons of one mark. */
const ICON_WIDTH: Record<MarkIcon, number> = {
  "yellow-card": 12,
  "red-card": 12,
  "second-yellow": 26,
  "sub-swap": 17,
};
const ICON_GAP = 2;
/** The drawn width of a mark with these icons. */
export function markWidth(icons: MarkIcon[]): number {
  return icons.reduce((sum, i) => sum + ICON_WIDTH[i], 0) + ICON_GAP * (icons.length - 1);
}
/** Marks of a lane keep this clear of each other and of a stem. */
export const MARK_CLEAR = 3;

export type Hang = "earlier" | "center" | "later";
/** The stem stands this far in from the label's end, so the ball joins a straight edge and not the
 * rounded corner; at the very end (TIGHT) only where goals are too close for it. */
export const INSET = 14;
const TIGHT = STEM_W / 2;
const HANGS: { hang: Hang; inset: number }[] = [
  { hang: "earlier", inset: INSET },
  { hang: "center", inset: 0 },
  { hang: "later", inset: INSET },
  { hang: "earlier", inset: TIGHT },
  { hang: "later", inset: TIGHT },
];

export type Box = { left: number; right: number; top: number; bottom: number };

/** The label box for a hang at stem x with the estimated width. */
export function boxFor(
  stemX: number,
  width: number,
  hang: Hang,
  inset: number,
): { left: number; right: number } {
  if (hang === "earlier") return { left: stemX + inset - width, right: stemX + inset };
  if (hang === "center") return { left: stemX - width / 2, right: stemX + width / 2 };
  return { left: stemX - inset, right: stemX - inset + width };
}

export function stemHitsBox(stemX: number, box: { left: number; right: number }): boolean {
  return stemX + STEM_W / 2 + STEM_CLEAR > box.left && stemX - STEM_W / 2 - STEM_CLEAR < box.right;
}

export type Pending = {
  key: string;
  side: TeamSide;
  name: string;
  suffix: string | null;
  assist: string | null;
  minuteText: string;
  chip: string | null;
  card: EventCard;
  order: number;
  zone: boolean;
  stemX: number;
  width: number;
  height: number;
};

export type Placement = {
  p: Pending;
  row: number;
  hang: Hang;
  /** How far the stem stands in from the label's end (not for `center`). */
  inset: number;
  left: number;
  right: number;
};

export type SideLayout = { placed: Placement[]; rows: number };

/** An arrangement of the labels so far, and what it costs. */
type State = { placed: Placement[]; cost: number };

/** What an arrangement is judged by, from the worst: a label past the bar's end makes the strip
 * scroll; a row makes it taller; an earlier goal above a later one; a label away from the bar; a
 * hang other than toward earlier minutes. */
const COST = { overflow: 10_000, row: 100, underneath: 10, away: 1, hang: 0.1 };
/** Arrangements kept after each label: far more than a side's goals need. */
const BEAM = 200;

/** Every place `p` can take beside the labels already placed. */
function placesFor(p: Pending, placed: Placement[], limit: number): State[] {
  const keys = [...new Set(placed.map((q) => q.row))].sort((x, y) => x - y);
  const outer = keys.length ? (keys[0] as number) - 1 : 0;
  const inner = keys.length ? (keys.at(-1) as number) + 1 : 0;
  const states: State[] = [];
  for (const row of new Set([outer, ...keys, inner])) {
    const opened = !keys.includes(row);
    for (const [h, { hang, inset }] of HANGS.entries()) {
      const box = boxFor(p.stemX, p.width, hang, inset);
      if (box.left < -STEM_W / 2) continue;
      const past = Math.max(0, box.right - limit - STEM_W / 2);
      // Only as the last resort, and that one always fits: next to the bar, toward later minutes
      // (stems are at least STEM_SPACING apart and every earlier stem is at a smaller x).
      if (past > 0 && !(row === inner && hang === "later" && inset === TIGHT)) continue;
      const clash = placed.some((q) => {
        if (q.row === row) return box.left < q.right + LABEL_GAP && q.left < box.right + LABEL_GAP;
        // q is outer: its stem passes this row. q is inner: this stem passes q's row.
        return q.row < row ? stemHitsBox(q.p.stemX, box) : stemHitsBox(p.stemX, q);
      });
      if (clash) continue;
      const above = placed.filter((q) => q.row < row && box.left < q.right + LABEL_GAP).length;
      const cost =
        (past > 0 ? COST.overflow + past : 0) +
        (opened ? COST.row : 0) +
        above * COST.underneath +
        keys.filter((k) => k > row).length * COST.away +
        h * COST.hang;
      states.push({ placed: [...placed, { p, row, hang, inset, ...box }], cost });
    }
  }
  return states;
}

/** Rows and hangs for one side's labels, given in x order. */
export function placeSide(pending: Pending[], limit: number): SideLayout {
  let beam: State[] = [{ placed: [], cost: 0 }];
  for (const p of pending) {
    beam = beam
      .flatMap((state) =>
        placesFor(p, state.placed, limit).map((next) => ({
          placed: next.placed,
          cost: state.cost + next.cost,
        })),
      )
      .sort((a, b) => a.cost - b.cost)
      .slice(0, BEAM);
  }
  const placed = (beam[0] as State).placed;
  // Row keys become 0 (outermost) .. n-1.
  const order = [...new Set(placed.map((q) => q.row))].sort((x, y) => x - y);
  return { placed: placed.map((q) => ({ ...q, row: order.indexOf(q.row) })), rows: order.length };
}

/** The height of each row, outermost first: its tallest label. */
export function rowHeights({ placed, rows }: SideLayout): number[] {
  return Array.from({ length: rows }, (_, row) =>
    Math.max(...placed.filter((q) => q.row === row).map((q) => q.p.height)),
  );
}

/** From the outer edge of a side to the bar. A side with no goal keeps only the room for its marks. */
export function laneHeight(heights: number[]): number {
  if (heights.length === 0) return MARK_ZONE + 12;
  return heights.reduce((sum, h) => sum + h + ROW_GAP, 0) + MARK_ZONE;
}

export type LaneItem = { order: number; want: number; width: number };
export type Wall = { order: number; x: number; half: number };

/** Centres for items that must keep their order inside [from, to], as near their `want` as the
 * spacing allows (clusters of neighbours that push each other). When they cannot all fit with the
 * full spacing, the spacing is tightened evenly (down to touching, then overlapping). */
export function solveStretch(
  items: LaneItem[],
  from: number,
  to: number,
): { xs: number[]; tight: boolean } {
  const n = items.length;
  const widths = items.map((i) => i.width);
  const total = widths.reduce((a, b) => a + b, 0) + MARK_CLEAR * (n - 1);
  if (total > to - from) {
    // Too narrow for the spacing: the centres are spread evenly over the stretch, in order, so no
    // mark crosses a wall (a stretch of no width puts them all at its middle).
    const span = Math.max(0, to - from);
    const xs = items.map((_, i) => (span === 0 ? (from + to) / 2 : from + (span * (i + 0.5)) / n));
    return { xs, tight: true };
  }
  const sep = (i: number) => ((widths[i] as number) + (widths[i + 1] as number)) / 2 + MARK_CLEAR;
  type Cluster = { first: number; last: number; c0: number };
  const offset = (cluster: Cluster, i: number) => {
    let o = 0;
    for (let k = cluster.first; k < i; k++) o += sep(k);
    return o;
  };
  const settle = (c: Cluster): Cluster => {
    let sum = 0;
    for (let i = c.first; i <= c.last; i++) sum += (items[i] as LaneItem).want - offset(c, i);
    const lo = from + (widths[c.first] as number) / 2;
    const hi = to - (widths[c.last] as number) / 2 - offset(c, c.last);
    return { ...c, c0: Math.min(Math.max(sum / (c.last - c.first + 1), lo), hi) };
  };
  let clusters = items.map((_, i) => settle({ first: i, last: i, c0: 0 }));
  for (let merged = true; merged; ) {
    merged = false;
    for (let k = 1; k < clusters.length; k++) {
      const prev = clusters[k - 1] as Cluster;
      const cur = clusters[k] as Cluster;
      if (prev.c0 + offset(prev, prev.last) + sep(prev.last) > cur.c0 + 1e-9) {
        clusters = [
          ...clusters.slice(0, k - 1),
          settle({ first: prev.first, last: cur.last, c0: 0 }),
          ...clusters.slice(k + 1),
        ];
        merged = true;
        break;
      }
    }
  }
  const xs = new Array<number>(n).fill(0);
  for (const c of clusters) for (let i = c.first; i <= c.last; i++) xs[i] = c.c0 + offset(c, i);
  return { xs, tight: false };
}

/**
 * The marks of one lane (one side of the bar). Stems and the dashed lines are walls: a mark stays
 * on its own minute's side of every wall (the same minute as a goal may stand on either side of
 * its stem), and the marks between two walls keep minute order, as near their minute as the
 * spacing allows. A stretch too narrow for the spacing tightens it evenly rather than let a mark
 * cross a wall. Returns the centre of each item and whether its stretch was tightened.
 */
export function layoutLane(
  items: LaneItem[],
  walls: Wall[],
  from: number,
  to: number,
): { x: number; tight: boolean }[] {
  const sorted = [...walls].sort((a, b) => a.x - b.x);
  const room = (k: number) => {
    const left = sorted[k - 1];
    const right = sorted[k];
    return (right ? right.x - right.half : to) - (left ? left.x + left.half : from);
  };
  // The stretch an item sits in = how many walls are before it. An item of the same minute as a
  // wall (a goal's stem) may be on either side. Items with a fixed stretch are counted first; then
  // each tied item (in order) takes the side nearer its minute if the room left there, after the
  // items already in it, still holds it, else the side with the most room left.
  const stretchOf = new Array<number>(items.length).fill(0);
  const used = new Map<number, { width: number; count: number }>();
  const take = (k: number, width: number) => {
    const u = used.get(k) ?? { width: 0, count: 0 };
    used.set(k, { width: u.width + width, count: u.count + 1 });
  };
  const roomAfter = (k: number, width: number) => {
    const u = used.get(k) ?? { width: 0, count: 0 };
    return room(k) - (u.width + width + MARK_CLEAR * u.count);
  };
  const tied: number[] = [];
  for (const [i, it] of items.entries()) {
    if (sorted.some((w) => w.order === it.order)) {
      tied.push(i);
    } else {
      stretchOf[i] = sorted.filter((w) => w.order < it.order).length;
      take(stretchOf[i] as number, it.width);
    }
  }
  tied.sort((p, q) => (items[p] as LaneItem).order - (items[q] as LaneItem).order || p - q);
  for (const i of tied) {
    const it = items[i] as LaneItem;
    const before = sorted.filter((w) => w.order < it.order).length;
    const ties = sorted.filter((w) => w.order === it.order);
    const preferred = before + ties.filter((w) => it.want >= w.x).length;
    let best = preferred;
    if (roomAfter(preferred, it.width) < 0) {
      for (let k = before; k <= before + ties.length; k++) {
        if (roomAfter(k, it.width) > roomAfter(best, it.width)) best = k;
      }
    }
    stretchOf[i] = best;
    take(best, it.width);
  }
  const out = new Array<{ x: number; tight: boolean }>(items.length);
  for (let k = 0; k <= sorted.length; k++) {
    const ids = items
      .map((_, i) => i)
      .filter((i) => stretchOf[i] === k)
      .sort((p, q) => (items[p] as LaneItem).order - (items[q] as LaneItem).order || p - q);
    if (ids.length === 0) continue;
    const leftWall = sorted[k - 1];
    const rightWall = sorted[k];
    const { xs, tight } = solveStretch(
      ids.map((i) => items[i] as LaneItem),
      leftWall ? leftWall.x + leftWall.half : from,
      rightWall ? rightWall.x - rightWall.half : to,
    );
    ids.forEach((id, j) => {
      out[id] = { x: xs[j] as number, tight };
    });
  }
  return out;
}
