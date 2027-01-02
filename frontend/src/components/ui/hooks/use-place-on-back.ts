"use client";

import { useEffect } from "react";
import { isModifiedClick } from "@/components/ui/links/jump";

/** For a list whose filters end its address in `#`: Back to one is taken by Chrome to that place, not
 * to where the reader was, so the entry he leaves by a link lets go of it. An address he copies
 * keeps it. */
export function usePlaceOnBack() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const { hash, pathname, search } = window.location;
      if (hash === "" || isModifiedClick(event)) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.pathname === pathname) return;
      window.history.replaceState(window.history.state, "", pathname + search);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
}
