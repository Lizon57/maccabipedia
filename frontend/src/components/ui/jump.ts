import type { MouseEvent } from "react";

/** A click that the browser should handle itself: a new tab, a download, a middle click. */
export function isModified(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scrolls to a heading, then moves focus to it so Tab continues from there. */
export function scrollToHeading(id: string) {
  const heading = document.getElementById(id);
  if (heading === null) return;
  heading.scrollIntoView({ behavior: reducedMotion() ? "instant" : "smooth", block: "start" });
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}

/** Opens a folded section the way the reader would, by its own button; nothing when it is open. */
export function openFold(section: Element | null) {
  if (!section?.hasAttribute("data-closed")) return;
  section.querySelector<HTMLElement>("[data-fold]")?.click();
}

/** Picks the tab of a panel the way the reader would. */
export function pressTab(panelId: string) {
  document
    .querySelector<HTMLElement>(`[role="tab"][aria-controls="${CSS.escape(panelId)}"]`)
    ?.click();
}

/** A link to a heading of the same page, as a click handler: scrolls and focuses the heading and
 * leaves the address alone, so Back does not stop at a `#` entry. A modified click is the
 * browser's. */
export function jumpTo(id: string) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || isModified(event)) return;
    event.preventDefault();
    scrollToHeading(id);
  };
}
