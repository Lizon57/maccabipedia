"use client";

import { type ReactNode, type UIEvent, useEffect, useRef } from "react";

/** Less than this is a finger resting, not a scroll (px). */
const SCROLLED_FROM = 4;

function markScrolled({ currentTarget }: UIEvent<HTMLElement>) {
  // Right to left: `scrollLeft` goes below zero.
  const scrolled = Math.abs(currentTarget.scrollLeft) > SCROLLED_FROM;
  currentTarget.toggleAttribute("data-scrolled", scrolled);
}

/** The scroll region of a `DataTable`: `data-scrolled` while it is scrolled sideways, for the
 * table's own CSS (a name cut short to make room), and `data-fits` while there is nothing to
 * scroll (the table's CSS hides its scroll hint then). Without scripts it just scrolls, and the
 * hint stays. */
export function SideScroll({
  className,
  label,
  children,
}: {
  className: string | undefined;
  /** The region's accessible name. */
  label: string;
  children: ReactNode;
}) {
  const region = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = region.current;
    if (element === null) return;
    const mark = () =>
      element.toggleAttribute("data-fits", element.scrollWidth <= element.clientWidth);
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
