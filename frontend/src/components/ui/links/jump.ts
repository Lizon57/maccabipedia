import type { MouseEvent } from "react";
import { JUMP_EVENT } from "@/lib/header-scroll";

/** A click that the browser should handle itself: a new tab, a download, a middle click. */
export function isModified(event: MouseEvent<Element>): boolean {
  return isModifiedClick(event.nativeEvent);
}

/** The same for a listener on the document. */
export function isModifiedClick(event: globalThis.MouseEvent): boolean {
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

/** Our own scroll to a list (`#id`), told to the header first: a move up would else bring the whole
 * header back over the list's start. `onlyBack`: only when the reader is below that start. */
export function scrollToList(id: string, onlyBack = false) {
  document.dispatchEvent(new Event(JUMP_EVENT));
  // a frame later the header has made its room
  requestAnimationFrame(() => {
    const list = document.getElementById(id);
    if (list === null) return;
    const px = (value: string) => Number.parseFloat(value) || 0;
    const clear =
      px(getComputedStyle(document.documentElement).scrollPaddingBlockStart) +
      px(getComputedStyle(list).scrollMarginBlockStart);
    // the root's padding has a little air, which is no reason to move
    if (onlyBack && list.getBoundingClientRect().top >= clear - 16) return;
    list.scrollIntoView();
  });
}

/** Opens a folded section the way the reader would, by its own button; nothing when it is open. */
export function openFold(section: Element | null) {
  if (!section?.hasAttribute("data-closed")) return;
  section.querySelector<HTMLElement>("[data-fold]")?.click();
}

/** Goes to an element by its id, opening the folded section it is in: a frame later then, once what was
 * opened has laid out. */
export function goInto(id: string) {
  const shut = document.getElementById(id)?.closest("section[data-closed]") ?? null;
  if (shut === null) return scrollToHeading(id);
  openFold(shut);
  requestAnimationFrame(() => scrollToHeading(id));
}

/** Picks the tab of a panel the way the reader would. */
export function pressTab(panelId: string) {
  document
    .querySelector<HTMLElement>(`[role="tab"][aria-controls="${CSS.escape(panelId)}"]`)
    ?.click();
}

/** A link to a heading of the same page, as a click handler: opens its section, scrolls to the
 * heading, focuses it and leaves the address alone, so Back does not stop at a `#` entry. A modified
 * click is the browser's. */
export function jumpTo(id: string) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || isModified(event)) return;
    event.preventDefault();
    goInto(id);
  };
}
