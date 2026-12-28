"use client";

import { useEffect } from "react";
import { DESKTOP_QUERY } from "./desktop-query";

const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);

/** A panel taller than a low window scrolls itself. */
function scrollsItself(target: Element | null): boolean {
  const panel = target?.closest("details[open] > div");
  return !!panel && panel.scrollHeight > panel.clientHeight;
}

const elementOf = (event: Event) => (event.target instanceof Element ? event.target : null);

/** While a desktop panel is open the page stands still: the wheel, touch and keys do not scroll it.
 * Its scrollbar stays (hiding it would leave a gap or shift the page); pressing it is an outside
 * click, which closes the panel. */
export function useScrollLock(panelOpen: boolean) {
  useEffect(() => {
    if (!panelOpen) return;
    const held = () => window.matchMedia(DESKTOP_QUERY).matches;
    const onMove = (event: WheelEvent | TouchEvent) => {
      // Ctrl and the wheel, or two fingers, zoom.
      if (!held() || event.ctrlKey || ("touches" in event && event.touches.length > 1)) return;
      if (scrollsItself(elementOf(event))) return;
      event.preventDefault();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = elementOf(event);
      // Space presses a menu button, and writes in a field, where the arrows move too.
      if (!held() || !SCROLL_KEYS.has(event.key) || target?.closest("input, textarea")) return;
      if (event.key === " " && target?.closest("summary, button")) return;
      // A panel taller than a low window scrolls itself, by the keys too.
      if (scrollsItself(target)) return;
      event.preventDefault();
    };
    document.addEventListener("wheel", onMove, { passive: false });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("wheel", onMove);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [panelOpen]);
}
