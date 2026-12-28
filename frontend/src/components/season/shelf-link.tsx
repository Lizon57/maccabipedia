"use client";

import type { MouseEvent, ReactNode } from "react";
import { isModified, openFold, pressTab, scrollToHeading } from "@/components/ui/links/jump";
import { hashId } from "@/lib/hash";
import { GAMES_HEADING } from "@/lib/season/section-ids";

/** A hero box that opens its games tab: the games section unfolds, the tab is picked and the page
 * goes to the section's title. The address stays as it is, so Back does not stop at a `#`. Without
 * scripts, and in a new tab, it is a plain `#` link. */
export function ShelfLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    const panel = hashId(href);
    if (panel === null || event.defaultPrevented || isModified(event)) return;
    event.preventDefault();
    openFold(document.getElementById(GAMES_HEADING)?.closest("section") ?? null);
    pressTab(panel);
    // A frame later: the section and the tab have laid out.
    requestAnimationFrame(() => scrollToHeading(GAMES_HEADING));
  }
  return (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  );
}
