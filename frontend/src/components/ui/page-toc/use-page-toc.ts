"use client";

import { type MouseEvent, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { hashId } from "@/lib/hash";
import {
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

type Hold = { id: string; lastScrollAt: number };

const NONE: TocCurrent = { part: null, entry: null };

const byId = (id: string) => document.getElementById(id);

/** A click that the browser should handle itself: a new tab, a download, a middle click. */
function isModified(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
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
 * only when they change, the progress straight into a CSS variable. The open games tab is read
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
    const entries = placesOf(parts);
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
      const places = entries.map(placeOf);
      const held = hold.current;
      // A held entry whose panel got hidden (the reader changed tab) is dropped.
      if (held !== null && places.find((p) => p.id === held.id)?.top == null) hold.current = null;
      const atEnd =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const id = hold.current?.id ?? markedEntry(places, window.innerHeight, atEnd);
      const part = partOf(parts, id);
      setCurrent((prev) =>
        prev.entry === id && prev.part === (part?.id ?? null)
          ? prev
          : { part: part?.id ?? null, entry: id },
      );

      const box = wrap.current?.getBoundingClientRect();
      if (box !== undefined) {
        const isStuck = box.top <= 0 && box.bottom > 0;
        setStuck((prev) => (prev === isStuck ? prev : isStuck));
        const range = Math.max(1, box.height - window.innerHeight);
        const progress = Math.min(1, Math.max(0, -box.top / range));
        nav.current?.style.setProperty("--toc-progress", progress.toFixed(4));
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

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("wheel", onUserMove, { passive: true });
    window.addEventListener("touchmove", onUserMove, { passive: true });
    schedule();
    return () => {
      cancelAnimationFrame(frame);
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
      // The address stays as it is: the browser keeps the reader's place on Back by itself. A games
      // entry opens its tab the way the reader would (and so holds, like a tab the reader opens).
      if (entry.landing !== undefined) {
        document
          .querySelector<HTMLElement>(`[role="tab"][aria-controls="${CSS.escape(entry.id)}"]`)
          ?.click();
      }
      goTo(entry);
    },
    [goTo],
  );

  const onTop = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || isModified(event)) return;
    event.preventDefault();
    hold.current = null;
    window.scrollTo({ top: 0, behavior: reducedMotion() ? "instant" : "smooth" });
  }, []);

  // A link opened in a new tab names a games tab whose panel is hidden at load, so the browser
  // cannot land on it: scroll once, once `Tabs` has opened it. A reload keeps the place.
  useEffect(() => {
    const timing = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    // Only the page the document was loaded with: a page the router reached from another address
    // is skipped. (Back from a game to a page opened by such a link does scroll again, to the link.)
    if (timing?.type !== "navigate" || timing.name !== window.location.href) return;
    const id = hashId(window.location.hash);
    const entry = placesOf(parts).find((e) => e.id === id);
    if (entry?.landing === undefined) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => goTo(entry)));
    return () => cancelAnimationFrame(frame);
  }, [parts, goTo]);

  return { current, stuck, onJump, onTop };
}
