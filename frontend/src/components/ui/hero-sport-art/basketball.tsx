import { Arc, atEnd, boxX, Circle, type Court, type End, Line, Rect } from "./drawing";

// Basketball, in metres (FIBA rules). The court is 28 x 15 m; the origin is its top-left corner,
// x runs along the length, so the baskets are near x = 0 and x = 28.
const COURT_LENGTH = 28;
const COURT_WIDTH = 15;
const CENTRE_CIRCLE_RADIUS = 1.8;
const LANE_LENGTH = 5.8;
const LANE_WIDTH = 4.9;
const FREE_THROW_CIRCLE_RADIUS = 1.8;
const THREE_POINT_RADIUS = 6.75;
/** The three-point line's straight parts run this far inside each sideline. */
const THREE_POINT_CORNER_INSET = 0.9;
/** From the baseline to the hoop's centre. */
const HOOP_DISTANCE = 1.575;
/** From the baseline to the backboard. */
const BACKBOARD_DISTANCE = 1.2;
const BACKBOARD_WIDTH = 1.8;
/** Drawn twice the real hoop radius (0.225 m), so it reads at hero size. */
const HOOP_RADIUS_DRAWN = 0.45;
/** The backboard is drawn heavier than the other lines, in screen px. */
const BACKBOARD_STROKE = 4;

const MIDDLE = COURT_WIDTH / 2;

function BasketEnd({ end }: { end: End }) {
  return (
    <>
      {/* lane (the key) and its free-throw circle */}
      <Rect
        x={boxX(COURT_LENGTH, end, LANE_LENGTH)}
        y={MIDDLE - LANE_WIDTH / 2}
        width={LANE_LENGTH}
        height={LANE_WIDTH}
      />
      <Circle cx={atEnd(COURT_LENGTH, end, LANE_LENGTH)} cy={MIDDLE} r={FREE_THROW_CIRCLE_RADIUS} />
      {/* three-point line: the arc round the hoop, and its straight corner parts to the baseline */}
      <Arc
        cx={atEnd(COURT_LENGTH, end, HOOP_DISTANCE)}
        cy={MIDDLE}
        r={THREE_POINT_RADIUS}
        withinY={[THREE_POINT_CORNER_INSET, COURT_WIDTH - THREE_POINT_CORNER_INSET]}
        tailX={atEnd(COURT_LENGTH, end, 0)}
        bulge={end === "left" ? "right" : "left"}
      />
      {/* backboard and hoop */}
      <Line
        x1={atEnd(COURT_LENGTH, end, BACKBOARD_DISTANCE)}
        y1={MIDDLE - BACKBOARD_WIDTH / 2}
        x2={atEnd(COURT_LENGTH, end, BACKBOARD_DISTANCE)}
        y2={MIDDLE + BACKBOARD_WIDTH / 2}
        strokeWidth={BACKBOARD_STROKE}
      />
      <Circle cx={atEnd(COURT_LENGTH, end, HOOP_DISTANCE)} cy={MIDDLE} r={HOOP_RADIUS_DRAWN} />
    </>
  );
}

export const basketballCourt: Court = {
  bounds: { left: 0, top: 0, width: COURT_LENGTH, height: COURT_WIDTH },
  marks: (
    <>
      {/* sidelines and baselines */}
      <Rect x={0} y={0} width={COURT_LENGTH} height={COURT_WIDTH} />
      {/* halfway line, centre circle */}
      <Line x1={COURT_LENGTH / 2} y1={0} x2={COURT_LENGTH / 2} y2={COURT_WIDTH} />
      <Circle cx={COURT_LENGTH / 2} cy={MIDDLE} r={CENTRE_CIRCLE_RADIUS} />
      <BasketEnd end="left" />
      <BasketEnd end="right" />
    </>
  ),
};
