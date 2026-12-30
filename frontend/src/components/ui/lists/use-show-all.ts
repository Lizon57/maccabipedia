"use client";

import { useRef } from "react";
import { flushSync } from "react-dom";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";
import type { FullList } from "./full-list";

/** "הצג הכל" of a list that scrolls inside is one way (owner, 2026-12-30): the block keeps the
 * height it had, so nothing below moves, and the button goes away. The focus it leaves goes to the
 * scrolling box, the `<section>` in `block`, which stays; `noBox` where there is none. Put `block`
 * on the box and the button together, `height` on what scrolls or holds them once open. `status`
 * is the list for `FullListStatus`: its retry button goes away too. */
export function useShowAll<Full>(id: string, list: FullList<Full>, noBox?: () => void) {
  const block = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useVisitState<number | null>(`list-height|${id}`, null);
  const box = () => block.current?.querySelector<HTMLElement>("section") ?? null;
  function keepFocus() {
    const region = box();
    if (region === null) noBox?.();
    else region.focus({ preventScroll: true });
  }
  return {
    block,
    height: list.open ? height : null,
    showAll() {
      if (block.current !== null) {
        const top = (box() ?? block.current).getBoundingClientRect().top;
        setHeight(block.current.getBoundingClientRect().bottom - top);
      }
      flushSync(list.onOpen); // a box that comes with the opening is there to take the focus
      keepFocus();
    },
    status: {
      ...list,
      retry() {
        list.retry();
        keepFocus();
      },
    },
  };
}
