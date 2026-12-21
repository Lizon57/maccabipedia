import { type Court, Dot, Line, Rect } from "./drawing";

// Volleyball, in metres (FIVB rules). The court is 18 x 9 m; the origin is its top-left corner,
// x runs along the length, so the net is across the middle at x = 9.
const COURT_LENGTH = 18;
const COURT_WIDTH = 9;
/** The attack lines are this far from the net's axis. */
const ATTACK_LINE_DISTANCE = 3;

// Deliberate liberties: the net is drawn as a band so it reads at hero size (real nets are a
// few cm thick), with mesh ticks and a post at each end, beyond the sidelines.
const NET_X = COURT_LENGTH / 2;
const NET_BAND_WIDTH = 1;
/** The net and its posts reach this far past each sideline. */
const NET_OVERHANG = 1;
/** Distance between the mesh ticks along the net. */
const NET_MESH_STEP = 1;
/** The post's dot size, in screen px. */
const POST_SIZE = 9;

const NET_TOP = -NET_OVERHANG;
const NET_BOTTOM = COURT_WIDTH + NET_OVERHANG;
const NET_LEFT = NET_X - NET_BAND_WIDTH / 2;
const NET_RIGHT = NET_X + NET_BAND_WIDTH / 2;
const MESH_TICK_COUNT = (NET_BOTTOM - NET_TOP) / NET_MESH_STEP + 1;
const MESH_TICKS = Array.from({ length: MESH_TICK_COUNT }, (_, i) => NET_TOP + i * NET_MESH_STEP);

export const volleyballCourt: Court = {
  bounds: {
    left: 0,
    top: -NET_OVERHANG,
    width: COURT_LENGTH,
    height: COURT_WIDTH + 2 * NET_OVERHANG,
  },
  marks: (
    <>
      {/* sidelines and end lines */}
      <Rect x={0} y={0} width={COURT_LENGTH} height={COURT_WIDTH} />
      {/* net: two tapes, mesh ticks between them, a post at each end */}
      <Line x1={NET_LEFT} y1={NET_TOP} x2={NET_LEFT} y2={NET_BOTTOM} />
      <Line x1={NET_RIGHT} y1={NET_TOP} x2={NET_RIGHT} y2={NET_BOTTOM} />
      {MESH_TICKS.map((y) => (
        <Line key={y} x1={NET_LEFT} y1={y} x2={NET_RIGHT} y2={y} />
      ))}
      <Dot x={NET_X} y={NET_TOP} size={POST_SIZE} />
      <Dot x={NET_X} y={NET_BOTTOM} size={POST_SIZE} />
      {/* attack lines */}
      <Line
        x1={NET_X - ATTACK_LINE_DISTANCE}
        y1={0}
        x2={NET_X - ATTACK_LINE_DISTANCE}
        y2={COURT_WIDTH}
      />
      <Line
        x1={NET_X + ATTACK_LINE_DISTANCE}
        y1={0}
        x2={NET_X + ATTACK_LINE_DISTANCE}
        y2={COURT_WIDTH}
      />
    </>
  ),
};
