"use client";

import type { MouseEvent } from "react";
import { isModified, reducedMotion } from "@/components/ui/links/jump";
import { noteBackLabel } from "@/lib/labels";
import { noteRefId } from "@/lib/notes/notes";
import styles from "./notes-section.module.css";

/** Opens what hides an element, the way the reader would: its folded section, its tab, the period
 * of the career its season is in. */
function reveal(element: Element) {
  element.closest("section[data-closed]")?.querySelector<HTMLElement>("[data-fold]")?.click();
  const away = element.closest<HTMLElement>("[data-away]")?.dataset.in;
  if (away !== undefined) {
    document.querySelector<HTMLElement>(`[data-opens="${CSS.escape(away)}"]`)?.click();
  }
  const panel = element.closest('[role="tabpanel"][hidden]');
  if (panel !== null) {
    document
      .querySelector<HTMLElement>(`[role="tab"][aria-controls="${CSS.escape(panel.id)}"]`)
      ?.click();
  }
}

/** A note's number in the list: back to its place in the page, opened if it was folded or in a tab
 * that is not showing. */
export function NoteBack({ number }: { number: number }) {
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    const place = document.getElementById(noteRefId(number));
    if (place === null || event.defaultPrevented || isModified(event)) return;
    event.preventDefault();
    reveal(place);
    // A frame later, once what was opened has laid out.
    requestAnimationFrame(() => {
      place.scrollIntoView({ behavior: reducedMotion() ? "instant" : "smooth", block: "center" });
      place.focus({ preventScroll: true });
    });
  }
  return (
    <a
      href={`#${noteRefId(number)}`}
      className={styles.back}
      aria-label={noteBackLabel(number)}
      data-note={number}
      onClick={onClick}
    >
      <span>{number}</span>
    </a>
  );
}
