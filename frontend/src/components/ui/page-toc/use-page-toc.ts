"use client";

import { type MouseEvent, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { hashId } from "@/lib/hash";
import {
  atPageEnd,
  holdReleased,
  landingOf,
  markedEntry,
  type Place,
  partOf,
  placesOf,
  type TocCurrent,
  type TocEntry,
  type TocPart,
} from "@/lib/page-toc";
import { useVisitState } from "../use-visit-state";

type Hold = { id: string; lastScrollAt: number };

const NONE: TocCurrent = { part: null, entry: null };

const byId = (id: string) => document.getElementById(id);

/** A click that the browser should handle itself: a new tab, a download, a middle click. */
function isModified(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/** A part's `<section>`, which carries `data-closed` while it is folded (T39). */
const sectionOf = (part: TocPart) => byId(part.id)?.closest("section") ?? null;

/** The ids of the parts that are folded now, read from the DOM like the open games tab. */
function closedParts(parts: readonly TocPart[]): Set<string> {
  return new Set(
    parts.filter((part) => sectionOf(part)?.hasAttribute("data-closed")).map((p) => p.id),
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scrolls to a heading, then moves focus to it so Tab continues from there. */
function scrollToHeading(id: string) {
  const heading = byId(id);
  if (heading === null) return;
  heading.scrollIntoView({ behavior: reducedMotion() ? "instant" : "smooth", block: "start" });
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}

/** Where the reader is, and what a click does (T38). One passive scroll listener and a resize one;
 * a frame later it reads at most a few heading tops, then writes: the marked entry and "stuck"
 * only when they change, the progress straight into a CSS variable of the header. The open games tab is read
 * from the DOM (its panel's `hidden`), so nothing is shared with `Tabs`. */
export function usePageToc(
  parts: TocPart[],
  wrap: RefObject<HTMLElement | null>,
  nav: RefObject<HTMLElement | null>,
) {
  const [current, setCurrent] = useState<TocCurrent>(NONE);
  const [stuck, setStuck] = useState(false);
  const hold = useRef<Hold | null>(null);
  const measure = useRef<() => void>(() => {});

  useEffect(() => {
    // Every place when all is open: the tabs below are read from it.
    const entries = placesOf(parts);
    const line = document.querySelector<HTMLElement>("[data-read-line]");
    let frame = 0;

    function placeOf(entry: TocEntry): Place {
      const heading = byId(landingOf(entry));
      if (heading === null) return { id: entry.id, top: null };
      if (entry.landing !== undefined) {
        const panel = byId(entry.id);
        if (panel === null || panel.hidden) return { id: entry.id, top: null };
      }
      return { id: entry.id, top: heading.getBoundingClientRect().top };
    }

    function run() {
      frame = 0;
      // A closed section is one place, its bar: its entries are not on the page.
      const places = placesOf(parts, closedParts(parts)).map(placeOf);
      const held = hold.current;
      // A held entry whose panel got hidden (the reader changed tab) or whose section got closed
      // is dropped.
      if (held !== null && places.find((p) => p.id === held.id)?.top == null) hold.current = null;
      const atEnd = atPageEnd(
        window.innerHeight,
        window.scrollY,
        document.documentElement.scrollHeight,
      );
      const id = hold.current?.id ?? markedEntry(places, window.innerHeight, atEnd);
      const part = partOf(parts, id);
      setCurrent((prev) =>
        prev.entry === id && prev.part === (part?.id ?? null)
          ? prev
          : { part: part?.id ?? null, entry: id },
      );

      const box = wrap.current?.getBoundingClientRect();
      if (box !== undefined) {
        // The nav is the wrapper's first child: once it sticks (under the header) it is below its top.
        const navTop = nav.current?.getBoundingClientRect().top ?? 0;
        const isStuck = navTop > box.top && box.bottom > 0;
        setStuck((prev) => (prev === isStuck ? prev : isStuck));
        const range = Math.max(1, box.height - window.innerHeight);
        const progress = Math.min(1, Math.max(0, -box.top / range));
        // The header's yellow line shows it, only while the bar stands under the header.
        if (isStuck) line?.style.setProperty("--page-read", progress.toFixed(4));
        else line?.style.removeProperty("--page-read");
      }
    }

    function schedule() {
      if (frame === 0) frame = requestAnimationFrame(run);
    }
    measure.current = schedule;

    function onScroll() {
      const held = hold.current;
      if (held !== null) {
        const now = performance.now();
        if (holdReleased(now - held.lastScrollAt, false)) hold.current = null;
        else held.lastScrollAt = now;
      }
      schedule();
    }
    function onUserMove() {
      if (hold.current !== null && holdReleased(0, true)) hold.current = null;
      schedule();
    }

    // The tab a games entry belongs to can change on the page. A tab the reader opens is marked
    // and held like a jump (the new panel can leave the heading far below the mark line).
    const tabbed = entries.filter((entry) => entry.landing !== undefined);
    const openTab = () => tabbed.find((entry) => byId(entry.id)?.hidden === false)?.id ?? null;
    let lastTab = openTab();
    // Only the reader's own tab choice holds: a tab the address opens (a link, a reload) does not.
    let tabInput = -Infinity;
    const onTabInput = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[role="tab"]') !== null) {
        tabInput = performance.now();
      }
    };
    document.addEventListener("click", onTabInput, true);
    document.addEventListener("keydown", onTabInput, true);
    const observer = new MutationObserver(() => {
      const now = openTab();
      if (now !== null && now !== lastTab && performance.now() - tabInput < 500) {
        hold.current = { id: now, lastScrollAt: performance.now() };
      }
      lastTab = now;
      schedule();
    });
    for (const entry of tabbed) {
      const panel = byId(entry.id);
      if (panel !== null)
        observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    }
    // A section folded or opened changes the page at once: the mark and the progress follow.
    for (const part of parts) {
      const section = sectionOf(part);
      if (section !== null)
        observer.observe(section, { attributes: true, attributeFilter: ["data-closed"] });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("wheel", onUserMove, { passive: true });
    window.addEventListener("touchmove", onUserMove, { passive: true });
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      line?.style.removeProperty("--page-read");
      observer.disconnect();
      document.removeEventListener("click", onTabInput, true);
      document.removeEventListener("keydown", onTabInput, true);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", onUserMove);
      window.removeEventListener("touchmove", onUserMove);
    };
  }, [parts, wrap, nav]);

  /** Marks the entry, held until the reader scrolls, and scrolls to it a frame later (so a tab
   * `Tabs` opens for it has laid out). */
  const goTo = useCallback(
    (entry: TocEntry) => {
      const known = placesOf(parts).some((e) => e.id === entry.id);
      hold.current = known ? { id: entry.id, lastScrollAt: performance.now() } : null;
      requestAnimationFrame(() => {
        scrollToHeading(landingOf(entry));
        measure.current();
      });
      measure.current();
    },
    [parts],
  );

  const onJump = useCallback(
    (entry: TocEntry, event: MouseEvent<HTMLAnchorElement>) => {
      if (event.defaultPrevented || isModified(event)) return;
      event.preventDefault();
      // A closed section opens first (its own button, as the reader would), so the jump below
      // measures the open page.
      const part = partOf(parts, entry.id);
      if (part !== null && sectionOf(part)?.hasAttribute("data-closed")) {
        sectionOf(part)?.querySelector<HTMLElement>("[data-fold]")?.click();
      }
      // The address stays as it is: the browser keeps the reader's place on Back by itself. A games
      // entry opens its tab the way the reader would (and so holds, like a tab the reader opens).
      if (entry.landing !== undefined) {
        document
          .querySelector<HTMLElement>(`[role="tab"][aria-controls="${CSS.escape(entry.id)}"]`)
          ?.click();
      }
      goTo(entry);
    },
    [goTo, parts],
  );

  const onTop = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || isModified(event)) return;
    event.preventDefault();
    hold.current = null;
    window.scrollTo({ top: 0, behavior: reducedMotion() ? "instant" : "smooth" });
  }, []);

  // A link opened in a new tab names a games tab whose panel is hidden at load, so the browser
  // cannot land on it: scroll once, once `Tabs` has opened it. Once per visit: Back and forward
  // bring the flag back (`useVisitState`), so they keep the reader's place; a link opened in a new
  // tab starts fresh (a reload is skipped below: the browser keeps its place). The flag is set only
  // when the scroll happens, so React's double effect in dev still scrolls.
  const [scrolled, setScrolled] = useVisitState<boolean>("toc-link-scrolled", false);
  useEffect(() => {
    if (scrolled) return;
    const timing = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    // Only the page the document was loaded with: a page the router reached from another address
    // is skipped.
    if (timing?.type !== "navigate" || timing.name !== window.location.href) return;
    const id = hashId(window.location.hash);
    const entry = placesOf(parts).find((e) => e.id === id);
    if (entry?.landing === undefined) return;
    // Two frames, so `Tabs` has laid out its tab; the cleanup cancels whichever is pending.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        setScrolled(true);
        goTo(entry);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [parts, goTo, scrolled, setScrolled]);

  return { current, stuck, onJump, onTop };
}
