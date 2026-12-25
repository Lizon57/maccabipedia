"use client";

import { type ReactNode, type UIEvent, useEffect, useRef } from "react";

/** Less than this is a finger resting, not a scroll (px). */
const SCROLLED_FROM = 4;

/** The scroll region of a `DataTable`: `data-scrolled` while it is scrolled sideways, for the
 * table's own CSS (a name cut short to make room), and `data-fits` while there is nothing to
 * scroll (the table's CSS hides its scroll hint then). Without scripts it just scrolls, and the
 * hint stays. */
export function SideScroll({
  className,
  label,
  onPlace,
  children,
}: {
  className: string | undefined;
  /** The region's accessible name. */
  label: string;
  /** Called with the region where it already measures: at the mount, at a resize and at a scroll
   * (the tile row's arrows). */
  onPlace?: (region: HTMLElement) => void;
  children: ReactNode;
}) {
  const region = useRef<HTMLElement>(null);
  const placed = useRef(onPlace);
  placed.current = onPlace;

  function markScrolled({ currentTarget }: UIEvent<HTMLElement>) {
    // Right to left: `scrollLeft` goes below zero.
    const scrolled = Math.abs(currentTarget.scrollLeft) > SCROLLED_FROM;
    currentTarget.toggleAttribute("data-scrolled", scrolled);
    placed.current?.(currentTarget);
  }

  useEffect(() => {
    const element = region.current;
    if (element === null) return;
    const mark = () => {
      element.toggleAttribute("data-fits", element.scrollWidth <= element.clientWidth);
      placed.current?.(element);
    };
    mark();
    // The region's own box changes with the window, the table inside it with its content.
    const watch = new ResizeObserver(mark);
    watch.observe(element);
    for (const child of element.children) watch.observe(child);
    return () => watch.disconnect();
  }, []);

  return (
    <section
      ref={region}
      className={className}
      aria-label={label}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region must take focus so the keyboard can scroll it
      tabIndex={0}
      onScroll={markScrolled}
    >
      {children}
    </section>
  );
}
