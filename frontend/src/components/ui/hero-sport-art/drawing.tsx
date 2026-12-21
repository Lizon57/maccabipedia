import type { ReactNode } from "react";

// Faint line-art behind the hero: one whole court per sport (T24), shared by every hero of that
// sport. A court is written in metres, as the sport's rules give them, with the origin at the
// court's top-left corner and x running along the long side. `courtArt` draws it once,
// landscape, inside one <g>, and again turned 90 degrees for portrait (same <g>, rotated, in a
// swapped viewBox). Drawn in `currentColor` (the hero sets the colour and the faint opacity).
// Decorative: the wrapper in ui/hero-band.tsx hides it from screen readers. `meet` keeps the
// court whole, centred and undistorted; `non-scaling-stroke` keeps every line the same CSS
// thickness at any size.

/** Which end of the court (its two short sides, the goal or baseline ends). */
export type End = "left" | "right";

/** The area a court needs, in metres: the court plus what is drawn beyond its outline. */
export type Bounds = { left: number; top: number; width: number; height: number };

export type Court = { bounds: Bounds; marks: ReactNode };

/** The x that is `distance` metres in from the end line of `end`, on a court `length` m long. */
export function atEnd(length: number, end: End, distance: number): number {
  return end === "left" ? distance : length - distance;
}

/** The left edge (x) of a box `depth` metres deep that stands on the end line of `end`. */
export function boxX(length: number, end: End, depth: number): number {
  return end === "left" ? 0 : length - depth;
}

/** Metres to drawing units: 1 unit is 10 cm, rounded to 1 mm. */
export function toUnits(metres: number): number {
  return Math.round(metres * 1000) / 100;
}

/** Metres rounded to 1 cm: for the worked-out end points of an arc, so its path stays short. */
function toCm(metres: number): number {
  return Math.round(metres * 100) / 100;
}

const NON_SCALING = { vectorEffect: "non-scaling-stroke" } as const;

/** A straight line. `strokeWidth` is in screen px (heavier than the usual 2), not metres. */
export function Line(props: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeWidth?: number;
}) {
  return (
    <line
      {...NON_SCALING}
      x1={toUnits(props.x1)}
      y1={toUnits(props.y1)}
      x2={toUnits(props.x2)}
      y2={toUnits(props.y2)}
      strokeWidth={props.strokeWidth}
    />
  );
}

/** A rectangle outline from its top-left corner. */
export function Rect(props: { x: number; y: number; width: number; height: number }) {
  return (
    <rect
      {...NON_SCALING}
      x={toUnits(props.x)}
      y={toUnits(props.y)}
      width={toUnits(props.width)}
      height={toUnits(props.height)}
    />
  );
}

export function Circle(props: { cx: number; cy: number; r: number }) {
  return (
    <circle {...NON_SCALING} cx={toUnits(props.cx)} cy={toUnits(props.cy)} r={toUnits(props.r)} />
  );
}

/** A mark too small to draw to scale: a zero-length round-capped path, a dot of `size` screen px
 * at any zoom. */
export function Dot({ x, y, size = 5 }: { x: number; y: number; size?: number }) {
  return <path {...NON_SCALING} d={`M${toUnits(x)} ${toUnits(y)}h0`} strokeWidth={size} />;
}

type ArcBase = {
  /** The circle's centre and radius. */
  cx: number;
  cy: number;
  r: number;
  /** Which way the arc bulges away from its two end points. */
  bulge: "left" | "right";
  /** If set, straight lines continue from the two end points to x = `tailX` (basketball: the
   * corner lines running to the baseline). */
  tailX?: number;
};

/** The line that cuts the circle: either a vertical one, or two horizontal ones. */
type ArcCut =
  | {
      /** The circle is cut by the vertical line x = `cutX`, and the arc is the part of the circle
       * on the bulge side of that line (football: the arc outside the penalty area). */
      cutX: number;
      withinY?: never;
    }
  | {
      /** The arc runs between the horizontal lines y = top and y = bottom (basketball: the
       * three-point arc between the two corner lines). They need not be centred on the circle. */
      withinY: [top: number, bottom: number];
      cutX?: never;
    };

/** How far the circle is from its centre along x at height y, or an error if y misses it. */
function halfWidthAt(r: number, offset: number): number {
  if (Math.abs(offset) > r)
    throw new Error(`Arc: a line ${offset} m from the centre misses a circle of radius ${r} m`);
  return Math.sqrt(r ** 2 - offset ** 2);
}

/** A minor arc of a circle, from its top end point to its bottom one (the large-arc flag is
 * always 0). The end points are worked out here, from the circle and the line that cuts it,
 * each on its own. */
export function Arc(props: ArcBase & ArcCut) {
  const { cx, cy, r, bulge, tailX } = props;
  const sign = bulge === "right" ? 1 : -1;
  let top: { x: number; y: number };
  let bottom: { x: number; y: number };
  if (props.cutX !== undefined) {
    const halfChord = halfWidthAt(r, props.cutX - cx);
    top = { x: props.cutX, y: toCm(cy - halfChord) };
    bottom = { x: props.cutX, y: toCm(cy + halfChord) };
  } else {
    const [topY, bottomY] = props.withinY;
    top = { x: toCm(cx + sign * halfWidthAt(r, topY - cy)), y: topY };
    bottom = { x: toCm(cx + sign * halfWidthAt(r, bottomY - cy)), y: bottomY };
  }
  const sweep = bulge === "right" ? 1 : 0;
  // Optional straight lines before and after the arc, out to x = tailX.
  const lead =
    tailX === undefined
      ? `M${toUnits(top.x)} ${toUnits(top.y)}`
      : `M${toUnits(tailX)} ${toUnits(top.y)}H${toUnits(top.x)}`;
  const trail = tailX === undefined ? "" : `H${toUnits(tailX)}`;
  const d = `${lead}A${toUnits(r)} ${toUnits(r)} 0 0 ${sweep} ${toUnits(bottom.x)} ${toUnits(bottom.y)}${trail}`;
  return <path {...NON_SCALING} d={d} />;
}

function svg(court: Court, portrait: boolean): ReactNode {
  const { left, top, width, height } = court.bounds;
  const [x, y, w, h] = [toUnits(left), toUnits(top), toUnits(width), toUnits(height)];
  // rotate(90) sends (x, y) to (-y, x): the box x in [x, x + w], y in [y, y + h] becomes
  // x in [-(y + h), -y], y in [x, x + w].
  const viewBox = portrait ? `${-(y + h)} ${x} ${h} ${w}` : `${x} ${y} ${w} ${h}`;
  return (
    <svg
      aria-hidden="true"
      focusable={false}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      overflow="visible"
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      height="100%"
      viewBox={viewBox}
    >
      <g transform={portrait ? "rotate(90)" : undefined}>{court.marks}</g>
    </svg>
  );
}

/** The court's two drawings: goals at the sides (landscape) and at top and bottom (portrait). */
export function courtArt(court: Court): { landscape: ReactNode; portrait: ReactNode } {
  return { landscape: svg(court, false), portrait: svg(court, true) };
}
