"use client";

// When the menu closes: a new page, a pressed link, a change of layout, Escape, a press outside.
import { type RefObject, useEffect, useRef } from "react";
import { DESKTOP_QUERY } from "./desktop-query";

type Close = {
  closePanels: () => void;
  closeDrawer: (returnFocus: boolean) => void;
};

/** A route change closes everything (not returning focus: the new page owns it). */
export function useCloseOnNavigation(
  pathname: string,
  closePanels: () => void,
  setDrawerOpen: (open: boolean) => void,
) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the trigger, not a value used inside
  useEffect(() => {
    closePanels();
    setDrawerOpen(false);
  }, [pathname, closePanels]);
}

/** A link click closes the panels, and the drawer too (the button gets focus back). This also
 * covers a link to the current page, where the route does not change. */
export function useCloseOnLink(
  navRef: RefObject<HTMLElement | null>,
  drawerOpen: boolean,
  { closePanels, closeDrawer }: Close,
) {
  const drawerOpenRef = useRef(false);
  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("a")) return;
      closePanels();
      if (drawerOpenRef.current) closeDrawer(true);
    };
    nav.addEventListener("click", onClick);
    return () => nav.removeEventListener("click", onClick);
  }, [navRef, closePanels, closeDrawer]);
}

/** Crossing the breakpoint closes the drawer. */
export function useCloseOnBreakpoint(setDrawerOpen: (open: boolean) => void) {
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => setDrawerOpen(false);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [setDrawerOpen]);
}

/** Escape closes the drawer, else the open panel, and gives the focus back. The listener exists
 * only while something is open. */
export function useCloseOnEscape(
  navRef: RefObject<HTMLElement | null>,
  panelOpen: boolean,
  drawerOpen: boolean,
  closeDrawer: (returnFocus: boolean) => void,
) {
  useEffect(() => {
    if (!panelOpen && !drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (drawerOpen) {
        closeDrawer(true);
        return;
      }
      const open = navRef.current?.querySelector<HTMLDetailsElement>("details[open]");
      if (open) {
        open.open = false;
        open.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [navRef, panelOpen, drawerOpen, closeDrawer]);
}

/** A press outside the open panel closes it. */
export function useCloseOnOutsidePress(
  panelOpen: boolean,
  drawerOpen: boolean,
  closePanels: () => void,
) {
  useEffect(() => {
    // The phone drawer covers the page: there is no "outside".
    if (!panelOpen || drawerOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const inside = event.target instanceof Element && event.target.closest("details[open]");
      if (!inside) closePanels();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [panelOpen, drawerOpen, closePanels]);
}
