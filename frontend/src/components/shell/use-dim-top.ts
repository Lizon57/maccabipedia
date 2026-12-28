"use client";

import { type RefObject, useEffect } from "react";

/** While a panel is open, keeps the dim layer's top at the menu row's bottom edge as the page
 * scrolls, and once the header has stopped sliding (it moves for 0.2s, and the row moves with it). */
export function useDimTop(navRef: RefObject<HTMLElement | null>, panelOpen: boolean) {
  useEffect(() => {
    const nav = navRef.current;
    if (!panelOpen || !nav) return;
    const update = () =>
      nav.style.setProperty("--dim-top", `${Math.max(0, nav.getBoundingClientRect().bottom)}px`);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const header = nav.closest("header");
    header?.addEventListener("transitionend", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      header?.removeEventListener("transitionend", update);
      nav.style.removeProperty("--dim-top");
    };
  }, [navRef, panelOpen]);
}
