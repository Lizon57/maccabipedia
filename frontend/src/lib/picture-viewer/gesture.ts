// The viewer's gestures (T186), as a state machine over pointer events. Pure: a point is measured
// from the middle of the stage, where the picture is centred.

/** How the picture stands: `scale` over its fitted size, moved by `x` and `y` px. */
export type View = { scale: number; x: number; y: number };

export const FIT: View = { scale: 1, x: 0, y: 0 };

type Size = { width: number; height: number };

export type Box = {
  stage: Size;
  /** The picture as fitted, before any zoom. */
  picture: Size;
  /** The width of its file. */
  file: number;
};

type Point = { x: number; y: number };

export type PointerInput = Point & {
  type: "down" | "move" | "up" | "cancel";
  id: number;
  /** In ms. */
  time: number;
  mouse: boolean;
};

type Finger = Point & { id: number };

export type Gesture = {
  view: View;
  fingers: readonly Finger[];
  /** `press`: not moved yet; `still`: moved, and moves nothing. */
  mode: "idle" | "press" | "swipe" | "drag" | "pinch" | "still";
  /** Where and how the one finger or the pinch began. */
  from: Point & { time: number; view: View; spread: number };
  /** The last tap of a finger, for a second one. */
  tapped: (Point & { time: number }) | null;
};

export const IDLE: Gesture = {
  view: FIT,
  fingers: [],
  mode: "idle",
  from: { x: 0, y: 0, time: 0, view: FIT, spread: 1 },
  tapped: null,
};

const TAP_SLOP = 10;
const MOUSE_SLOP = 4;
const TAP_MS = 250;
const SECOND_TAP_MS = 300;
const SECOND_TAP_PX = 30;
/** A swipe goes on past this part of the stage's width, or at this speed (px a ms). */
const SWIPE_PART = 0.25;
const SWIPE_SPEED = 0.5;
const SWIPE_LEAST = 30;
/** A zoom let go under this is none. */
const NO_ZOOM = 1.05;
const KEY_ZOOM = 1.5;
const KEY_MOVE = 80;

/** To the file's own size, at least twice and at most four times the fitted one. */
export function maxZoom({ picture, file }: Box): number {
  return Math.min(4, Math.max(2, file / picture.width));
}

/** A picture that fills less of its stage than this may have the stage grow with its zoom. */
const SMALL_SHARE = 0.5;

/** The height the stage of a phone's sheet may grow to for a zoomed picture; null: the window keeps
 * its size, as it does for a picture that fills half its stage or more. `stage` and `picture`: both
 * as fitted. The sheet's own maximum still holds. */
export function grownStage(stage: Size, picture: Size, scale: number): number | null {
  const share = (picture.width * picture.height) / (stage.width * stage.height);
  if (scale <= 1 || share >= SMALL_SHARE) return null;
  return Math.round(stage.height + picture.height * (scale - 1));
}

const within = (value: number, most: number) => Math.min(most, Math.max(-most, value));

/** Held at the picture's edges: no edge comes inside the stage's, and a side that fits stays in the
 * middle. */
export function hold({ scale, x, y }: View, { stage, picture }: Box): View {
  const most = (size: number, room: number) => Math.max(0, (size * scale - room) / 2);
  return {
    scale,
    x: within(x, most(picture.width, stage.width)) || 0,
    y: within(y, most(picture.height, stage.height)) || 0,
  };
}

/** Zooms to `scale`: what is under `to` stays there, or moves with it from `at`. */
export function zoomAt(view: View, scale: number, at: Point, box: Box, to: Point = at): View {
  const next = Math.min(maxZoom(box), Math.max(1, scale));
  const by = next / view.scale;
  return hold({ scale: next, x: to.x - (at.x - view.x) * by, y: to.y - (at.y - view.y) * by }, box);
}

const settle = (view: View): View => (view.scale < NO_ZOOM ? FIT : view);

/** What a key does to the picture: Enter's and a screen reader's press is `toggle`. Null: the key is
 * not the picture's, as the arrows are not when it is not zoomed. */
export function keyView(view: View, key: string, box: Box): View | null {
  const middle = { x: 0, y: 0 };
  const zoom = (scale: number) => settle(zoomAt(view, scale, middle, box));
  const move = (x: number, y: number) =>
    view.scale > 1 ? hold({ ...view, x: view.x + x, y: view.y + y }, box) : null;
  switch (key) {
    case "toggle":
      return view.scale > 1 ? FIT : zoom(maxZoom(box));
    case "+":
    case "=":
      return zoom(view.scale * KEY_ZOOM);
    case "-":
      return zoom(view.scale / KEY_ZOOM);
    case "0":
      return FIT;
    // The arrow shows more of that side.
    case "ArrowLeft":
      return move(KEY_MOVE, 0);
    case "ArrowRight":
      return move(-KEY_MOVE, 0);
    case "ArrowUp":
      return move(0, KEY_MOVE);
    case "ArrowDown":
      return move(0, -KEY_MOVE);
    default:
      return null;
  }
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const between = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** The state after one pointer event, and the picture to go to when a swipe was let go: 1 is the
 * next one, which a move to the right brings (Hebrew). */
export function gesture(
  state: Gesture,
  input: PointerInput,
  box: Box,
): { state: Gesture; go: 1 | -1 | null } {
  const { type, id, x, y, time, mouse } = input;
  const finger = { id, x, y };
  const stay = (next: Gesture) => ({ state: next, go: null });

  if (type === "down") {
    // A third finger is nobody's.
    if (state.fingers.length >= 2) return stay(state);
    const fingers = [...state.fingers, finger];
    const [first, second] = fingers as [Finger, Finger?];
    if (second === undefined) {
      const from = { x, y, time, view: state.view, spread: 1 };
      return stay({ ...state, fingers, mode: "press", from });
    }
    // A pinch ends a swipe.
    const view = state.mode === "swipe" ? FIT : state.view;
    const from = { ...between(first, second), time, view, spread: apart(first, second) || 1 };
    return stay({ ...state, view, fingers, mode: "pinch", from, tapped: null });
  }

  if (!state.fingers.some((one) => one.id === id)) return stay(state);
  const fingers = state.fingers.map((one) => (one.id === id ? finger : one));
  const { from } = state;

  if (type === "move") {
    if (state.mode === "pinch") {
      const [first, second] = fingers as [Finger, Finger];
      const scale = from.view.scale * (apart(first, second) / from.spread);
      const view = zoomAt(from.view, scale, from, box, between(first, second));
      return stay({ ...state, fingers, view });
    }
    const dx = x - from.x;
    const dy = y - from.y;
    let { mode } = state;
    if (mode === "press" && Math.hypot(dx, dy) >= (mouse ? MOUSE_SLOP : TAP_SLOP)) {
      if (state.view.scale > 1) mode = "drag";
      else mode = !mouse && Math.abs(dx) > Math.abs(dy) ? "swipe" : "still";
    }
    let { view } = state;
    if (mode === "drag") view = hold({ ...view, x: from.view.x + dx, y: from.view.y + dy }, box);
    if (mode === "swipe") view = { ...FIT, x: dx };
    return stay({ ...state, fingers, mode, view });
  }

  const left = fingers.filter((one) => one.id !== id);
  if (state.mode === "pinch") {
    const view = settle(state.view);
    const [last] = left;
    if (last === undefined) return stay({ ...state, view, fingers: left, mode: "idle" });
    // The finger left over only drags.
    const mode = view.scale > 1 ? "drag" : "still";
    const next = { x: last.x, y: last.y, time, view, spread: 1 };
    return stay({ ...state, view, fingers: left, mode, from: next });
  }

  const done: Gesture = { ...state, fingers: left, mode: "idle" };
  if (state.mode === "swipe") {
    const dx = x - from.x;
    const fast =
      Math.abs(dx) >= SWIPE_LEAST && Math.abs(dx) / Math.max(1, time - from.time) >= SWIPE_SPEED;
    const on = type === "up" && (Math.abs(dx) > box.stage.width * SWIPE_PART || fast);
    return { state: { ...done, view: FIT }, go: on ? (dx > 0 ? 1 : -1) : null };
  }
  if (type === "cancel" || state.mode !== "press") return stay(done);
  if (!mouse && time - from.time >= TAP_MS) return stay(done);
  const { tapped } = state;
  const second =
    tapped !== null && time - tapped.time < SECOND_TAP_MS && apart(tapped, input) < SECOND_TAP_PX;
  if (!mouse && !second) return stay({ ...done, tapped: { x, y, time } });
  const view = state.view.scale > 1 ? FIT : zoomAt(state.view, maxZoom(box), input, box);
  return stay({ ...done, view, tapped: null });
}
