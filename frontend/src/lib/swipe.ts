// A finger swipe across a banner (T44). Pure: the banner gives the distance the finger moved.

/** A shorter move is a tap (px). */
const SWIPE_PX = 40;

/** Which way a swipe turns the slides: to the right goes on (the page reads right to left), to the
 * left goes back. 0: no swipe (too short, or not more sideways than down: the reader is scrolling). */
export function swipeStep(dx: number, dy: number): 1 | -1 | 0 {
  if (Math.abs(dx) <= SWIPE_PX || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx > 0 ? 1 : -1;
}
