import { Arc, atEnd, boxX, Circle, type Court, Dot, type End, Line, Rect } from "./drawing";

// Football, in metres (IFAB Laws of the Game, law 1). The pitch is 105 x 68 m; the origin is its
// top-left corner, x runs along the length, so the goals are at x = 0 and x = 105.
const PITCH_LENGTH = 105;
const PITCH_WIDTH = 68;
const CENTRE_CIRCLE_RADIUS = 9.15;
const GOAL_WIDTH = 7.32;
const PENALTY_AREA_DEPTH = 16.5;
const PENALTY_AREA_WIDTH = GOAL_WIDTH + 2 * PENALTY_AREA_DEPTH;
const GOAL_AREA_DEPTH = 5.5;
const GOAL_AREA_WIDTH = GOAL_WIDTH + 2 * GOAL_AREA_DEPTH;
const PENALTY_SPOT_DISTANCE = 11;
const PENALTY_ARC_RADIUS = 9.15;
/** Drawn beyond the goal line, so the goals show as small boxes at the ends. */
const GOAL_DEPTH = 2;

const MIDDLE = PITCH_WIDTH / 2;

function Goal({ end }: { end: End }) {
  // The goal stands outside the goal line: left of x = 0, or right of x = 105.
  const x = end === "left" ? -GOAL_DEPTH : PITCH_LENGTH;
  return <Rect x={x} y={MIDDLE - GOAL_WIDTH / 2} width={GOAL_DEPTH} height={GOAL_WIDTH} />;
}

function GoalEnd({ end }: { end: End }) {
  return (
    <>
      {/* penalty area */}
      <Rect
        x={boxX(PITCH_LENGTH, end, PENALTY_AREA_DEPTH)}
        y={MIDDLE - PENALTY_AREA_WIDTH / 2}
        width={PENALTY_AREA_DEPTH}
        height={PENALTY_AREA_WIDTH}
      />
      {/* goal area */}
      <Rect
        x={boxX(PITCH_LENGTH, end, GOAL_AREA_DEPTH)}
        y={MIDDLE - GOAL_AREA_WIDTH / 2}
        width={GOAL_AREA_DEPTH}
        height={GOAL_AREA_WIDTH}
      />
      {/* penalty spot */}
      <Dot x={atEnd(PITCH_LENGTH, end, PENALTY_SPOT_DISTANCE)} y={MIDDLE} />
      {/* the arc outside the penalty area, round the penalty spot */}
      <Arc
        cx={atEnd(PITCH_LENGTH, end, PENALTY_SPOT_DISTANCE)}
        cy={MIDDLE}
        r={PENALTY_ARC_RADIUS}
        cutX={atEnd(PITCH_LENGTH, end, PENALTY_AREA_DEPTH)}
        bulge={end === "left" ? "right" : "left"}
      />
      <Goal end={end} />
    </>
  );
}

export const footballCourt: Court = {
  bounds: { left: -GOAL_DEPTH, top: 0, width: PITCH_LENGTH + 2 * GOAL_DEPTH, height: PITCH_WIDTH },
  marks: (
    <>
      {/* touchlines and goal lines */}
      <Rect x={0} y={0} width={PITCH_LENGTH} height={PITCH_WIDTH} />
      {/* halfway line */}
      <Line x1={PITCH_LENGTH / 2} y1={0} x2={PITCH_LENGTH / 2} y2={PITCH_WIDTH} />
      {/* centre circle and centre spot */}
      <Circle cx={PITCH_LENGTH / 2} cy={MIDDLE} r={CENTRE_CIRCLE_RADIUS} />
      <Dot x={PITCH_LENGTH / 2} y={MIDDLE} />
      <GoalEnd end="left" />
      <GoalEnd end="right" />
    </>
  ),
};
