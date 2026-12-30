"use client";

import { type RefObject, useEffect } from "react";

/** The open phone drawer: locks the page where it is, makes it inert, puts the focus in. */
export function useDrawerPage(navRef: RefObject<HTMLElement | null>, drawerOpen: boolean) {
  useEffect(() => {
    if (!drawerOpen) return;
    const nav = navRef.current;
    if (!nav) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const behind = [document.getElementById("main-content")];
    for (const element of behind) if (element) element.inert = true;
    nav.querySelector("a")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      for (const element of behind) if (element) element.inert = false;
    };
  }, [navRef, drawerOpen]);
}
