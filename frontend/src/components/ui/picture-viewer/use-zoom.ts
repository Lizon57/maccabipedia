import { type PointerEvent, useEffect, useRef, useState } from "react";
import { reducedMotion } from "@/components/ui/links/jump";
import {
  type Box,
  gesture,
  grownStage,
  hold,
  IDLE,
  keyView,
  type PointerInput,
} from "@/lib/picture-viewer/gesture";

const UNZOOMED = { zoomed: false, room: null as number | null };

/** The zoom and the swipe of the viewer's picture. A move writes the picture's `transform` only;
 * React draws again when a gesture ends zoomed or no longer so. `file`: the width of its file.
 * `room`: the height the stage may grow to (`grownStage`). */
export function useZoom(file: number, turn: (by: number) => void) {
  const stage = useRef<HTMLButtonElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const state = useRef(IDLE);
  const [{ zoomed, room }, setShown] = useState(UNZOOMED);
  /** The stage as it was before the zoom. */
  const fitted = useRef({ width: 0, height: 0 });

  function box(): Box | null {
    const around = stage.current;
    const image = picture.current;
    if (around === null || image === null || image.offsetWidth === 0) return null;
    return {
      stage: { width: around.clientWidth, height: around.clientHeight },
      picture: { width: image.offsetWidth, height: image.offsetHeight },
      file,
    };
  }

  /** What React draws of a view: whether it is zoomed, and the room its stage may take. */
  function show(scale: number) {
    const now = box();
    const room = now === null ? null : grownStage(fitted.current, now.picture, scale);
    setShown({ zoomed: scale > 1, room });
  }

  /** Called while the picture is still fitted: the stage has not grown. */
  function keepFitted() {
    const around = stage.current;
    if (around === null || state.current.view.scale > 1) return;
    fitted.current = { width: around.clientWidth, height: around.clientHeight };
  }

  function paint() {
    const image = picture.current;
    if (image === null) return;
    const { view, mode } = state.current;
    const unmoved = view.scale === 1 && view.x === 0 && view.y === 0;
    // With reduced motion a swipe does not slide the picture.
    const still = unmoved || (mode === "swipe" && reducedMotion());
    image.style.transform = still ? "" : `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
    // Under a finger it follows at once.
    image.style.transition = mode === "idle" || mode === "press" ? "" : "none";
  }

  // The sheet grows when zoomed, and a phone turns: the picture stays held at its edges.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `box` and `paint` read refs
  useEffect(() => {
    const around = stage.current;
    if (around === null) return;
    const watch = new ResizeObserver(() => {
      const now = box();
      if (now === null || state.current.fingers.length > 0) return;
      state.current = { ...state.current, view: hold(state.current.view, now) };
      paint();
    });
    watch.observe(around);
    return () => watch.disconnect();
  }, [file]);

  function pointer(type: PointerInput["type"], event: PointerEvent<HTMLButtonElement>) {
    const now = box();
    if (now === null || (type === "down" && event.button !== 0)) return;
    if (type === "down" && state.current.fingers.length === 0) keepFitted();
    // The finger stays the picture's wherever it goes.
    if (type === "down") event.currentTarget.setPointerCapture(event.pointerId);
    const around = event.currentTarget.getBoundingClientRect();
    const result = gesture(
      state.current,
      {
        type,
        id: event.pointerId,
        x: event.clientX - around.left - around.width / 2,
        y: event.clientY - around.top - around.height / 2,
        time: event.timeStamp,
        mouse: event.pointerType === "mouse",
      },
      now,
    );
    state.current = result.state;
    paint();
    if (result.state.fingers.length === 0) show(result.state.view.scale);
    if (result.go !== null) turn(result.go);
  }

  return {
    zoomed,
    room,
    stage,
    picture,
    /** True when the key was the picture's. `toggle`: Enter, Space or a screen reader's press. */
    key(key: string): boolean {
      keepFitted();
      const now = box();
      const view = now === null ? null : keyView(state.current.view, key, now);
      if (view === null) return false;
      state.current = { ...IDLE, view };
      paint();
      show(view.scale);
      return true;
    },
    /** For another picture. */
    reset() {
      state.current = IDLE;
      setShown(UNZOOMED);
    },
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => pointer("down", event),
      onPointerMove: (event: PointerEvent<HTMLButtonElement>) => pointer("move", event),
      onPointerUp: (event: PointerEvent<HTMLButtonElement>) => pointer("up", event),
      onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => pointer("cancel", event),
    },
  };
}
