"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import { useFits } from "@/components/ui/hooks/use-fits";
import { keepVisit, readVisit } from "@/components/ui/hooks/use-visit-state";

type Place = { top: number; left: number };

/** The key a region's place is kept under for the visit, from its `scrollKey`: what another block
 * writes to when it moves the region. */
export const scrollVisitKey = (scrollKey: string) => `scroll|${scrollKey}`;

/** Less than this under the box is the end of the list (px): a zoomed page has half pixels. */
const MORE_FROM = 4;

/** `data-more` while there is more below, for the CSS of a box that shows it. */
function markMore(el: HTMLElement) {
  el.toggleAttribute("data-more", el.scrollHeight - el.clientHeight - el.scrollTop > MORE_FROM);
}

type Props = {
  /** The key the place is kept under for this visit (Back and forward), unique on the page. */
  scrollKey: string;
  className: string | undefined;
  /** The region's accessible name. */
  label: string;
  /** When it changes the region goes back to the top (a new choice makes a new list), never at the
   * first draw: the restored place of Back stays. */
  resetKey?: string;
  children: ReactNode;
};

/** The scroll region of a `DataTable` that keeps its place on Back and forward: a link or a
 * reload starts at the top. Only the open view is restored (a hidden one has no size). It marks
 * `data-fits` like `SideScroll`, so the hint shows only when there is something to scroll, and
 * `data-more` while there is more below. */
export function ScrollRegion({ scrollKey, className, label, resetKey, children }: Props) {
  const { bfcacheId } = useRouter();
  const element = useRef<HTMLElement>(null);
  const frame = useRef(0);
  const placed = useRef(markMore);
  const visitKey = scrollVisitKey(scrollKey);

  // biome-ignore lint/correctness/useExhaustiveDependencies: restores once, as the page is drawn
  useLayoutEffect(() => {
    const place = readVisit<Place | null>(bfcacheId, visitKey, null);
    if (place !== null && element.current !== null) {
      element.current.scrollTop = place.top;
      element.current.scrollLeft = place.left;
    }
    return () => cancelAnimationFrame(frame.current);
  }, []);

  const lastReset = useRef(resetKey);
  useEffect(() => {
    if (lastReset.current === resetKey) return;
    lastReset.current = resetKey;
    const el = element.current;
    if (el === null) return;
    el.scrollTop = 0;
    // A region already at the top fires no scroll event: keep the top for Back here.
    keepVisit(bfcacheId, visitKey, { top: 0, left: el.scrollLeft });
  }, [resetKey, bfcacheId, visitKey]);

  // `data-fits` while there is nothing to scroll: the table's CSS hides its scroll hint then.
  useFits(element, placed);

  function onScroll() {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = element.current;
      if (el === null) return;
      keepVisit(bfcacheId, visitKey, { top: el.scrollTop, left: el.scrollLeft });
      markMore(el);
    });
  }

  return (
    <section
      ref={element}
      className={className}
      aria-label={label}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region must take focus so the keyboard can scroll it
      tabIndex={0}
      onScroll={onScroll}
    >
      {children}
    </section>
  );
}
