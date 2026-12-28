"use client";

import { type ReactNode, type UIEvent, useRef } from "react";
import { useFits } from "@/components/ui/hooks/use-fits";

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
  /** Called with the region where it already measures: at the first layout after the mount, at a resize and at a scroll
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

  useFits(region, placed);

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
