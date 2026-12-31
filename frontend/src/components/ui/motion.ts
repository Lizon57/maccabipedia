// What moves as something opens under a press, by a finger (T55) or a mouse (T156), and never for a
// reader who asked for less motion. A press by a script or the keyboard moves nothing (`isPress`), so
// a jump to a heading finds it in its place.

const MOVES = "(prefers-reduced-motion: no-preference)";
export const TIMING = { duration: 220, easing: "ease-out" };

/** Whether what this press opens should move: a real press (a click by a script or a key has no count). */
export const isPress = (event: { detail: number }): boolean =>
  event.detail > 0 && window.matchMedia(MOVES).matches;

/** What a tab shows comes up a little as it appears. */
export function rise(box: HTMLElement | null): void {
  box?.animate([{ opacity: 0, translate: "0 10px" }, {}], TIMING);
}
