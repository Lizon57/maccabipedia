import { type RefObject, useLayoutEffect, useRef } from "react";
import { isPress, TIMING } from "@/components/ui/motion";

/** What a box is while it slides: its `display`, and the space between it and its bar, which comes and
 * goes with it. */
type Look = { display: string; gap?: string };

/** The box is already as the state says (shown, or not displayed), so a closing one is displayed again
 * until it is gone. No more than a screen of it moves: the rest is out of sight. */
function slide(box: HTMLElement, open: boolean, { display, gap = "0px" }: Look): void {
  if (!open) box.style.display = display;
  const shut = { blockSize: "0px", marginBlockStart: `calc(-1 * ${gap})`, overflow: "clip" };
  const shown = {
    blockSize: `${Math.min(box.offsetHeight, window.innerHeight)}px`,
    marginBlockStart: "0px",
    overflow: "clip",
  };
  const moving = box.animate(open ? [shut, shown] : [shown, shut], TIMING);
  moving.onfinish = () => {
    box.style.display = "";
  };
}

/** A box that slides open under its bar, or closed, when a finger or a mouse presses the bar (T55, T156): the box's ref,
 * and what the press calls before it changes the state. Any other change of `open` is at once, and ends
 * a slide that is still on its way. */
export function useSlide(
  open: boolean,
  look: Look,
): [RefObject<HTMLDivElement | null>, (event: { detail: number }) => void] {
  const box = useRef<HTMLDivElement>(null);
  const moves = useRef(false);

  // Before the paint, or the box flashes at its full height.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `look` is the same words on every render
  useLayoutEffect(() => {
    if (box.current === null) return;
    for (const running of box.current.getAnimations()) running.cancel();
    box.current.style.display = "";
    if (moves.current) slide(box.current, open, look);
    moves.current = false;
  }, [open]);

  return [
    box,
    (event) => {
      moves.current = isPress(event);
    },
  ];
}
