// What moves as something opens under a finger (T55): on touch screens only, and never for a reader who
// asked for less motion. A press by a script or the keyboard moves nothing (`isTouch`), so a jump to a
// heading finds it in its place.

const MOVES = "(hover: none) and (prefers-reduced-motion: no-preference)";
export const TIMING = { duration: 220, easing: "ease-out" };

/** Whether what this press opens should move: a real press (a click by a script or a key has no count). */
export const isTouch = (event: { detail: number }): boolean =>
  event.detail > 0 && window.matchMedia(MOVES).matches;

/** What a tab shows comes up a little as it appears. */
export function rise(box: HTMLElement | null): void {
  box?.animate([{ opacity: 0, translate: "0 10px" }, {}], TIMING);
}
