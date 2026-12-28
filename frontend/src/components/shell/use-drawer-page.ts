"use client";

import { type RefObject, useEffect } from "react";
import type { SectionId } from "@/lib/nav";

/** The open phone drawer: locks the page where it is, makes it inert, opens a section, puts the
 * focus in. */
export function useDrawerPage(
  navRef: RefObject<HTMLElement | null>,
  drawerOpen: boolean,
  currentSection: SectionId | null,
) {
  useEffect(() => {
    if (!drawerOpen) return;
    const nav = navRef.current;
    if (!nav) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const behind = [document.getElementById("main-content")];
    for (const element of behind) if (element) element.inert = true;
    if (!nav.querySelector("details[open]")) {
      const section = nav.querySelector<HTMLDetailsElement>(
        `details[data-section="${currentSection ?? ""}"]`,
      );
      (section ?? nav.querySelector<HTMLDetailsElement>("details"))?.setAttribute("open", "");
    }
    nav.querySelector("summary")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      for (const element of behind) if (element) element.inert = false;
    };
  }, [navRef, drawerOpen, currentSection]);
}
