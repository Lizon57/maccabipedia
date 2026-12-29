// How the header follows the page's scroll: slim once the reader leaves the top, and whole again
// (`up`, laptops only: the CSS decides) once they scroll back up a little.

export type HeaderScroll = {
  slim: boolean;
  /** The reader is on the way up. */
  up: boolean;
  /** The furthest point of the present direction (px): what the next turn is measured from. */
  turn: number;
};

/** Slim from here on. */
const SLIM_FROM = 48;
/** A turn up must be meant; one down hides the first row almost at once. */
const TURN_UP = 40;
const TURN_DOWN = 8;

export const AT_TOP: HeaderScroll = { slim: false, up: false, turn: 0 };

/** The next state for the page at `y`. `jump`: the page moves by itself (a link to a place in it,
 * focus): the first row stays away, it would cover the place. */
export function headerAt(prev: HeaderScroll, y: number, jump: boolean): HeaderScroll {
  const slim = y > SLIM_FROM;
  if (jump) return { slim, up: false, turn: y };
  if (prev.up) {
    if (y - prev.turn > TURN_DOWN) return { slim, up: false, turn: y };
    return { slim, up: true, turn: Math.min(prev.turn, y) };
  }
  if (prev.turn - y > TURN_UP) return { slim, up: true, turn: y };
  return { slim, up: false, turn: Math.max(prev.turn, y) };
}

/** Sent on the document before our code scrolls the page by itself: not the reader's own scroll. */
export const JUMP_EVENT = "maccabipedia:jump";
