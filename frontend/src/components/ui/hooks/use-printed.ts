"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

let printed = false;

/** Calls back when the page is about to be printed: `beforeprint` for `page.pdf()` and
 * `window.print()`, the print media for who changes only that. */
export function subscribePrint(onChange: () => void): () => void {
  const media = matchMedia("print");
  const print = () => {
    printed = true;
    // The paper is laid out as soon as the event returns.
    flushSync(onChange);
  };
  const onMedia = () => {
    if (media.matches) print();
  };
  // `capture`: before `useDrawnRows` draws the rest of its rows, so they find it true.
  addEventListener("beforeprint", print, { capture: true });
  media.addEventListener("change", onMedia);
  return () => {
    removeEventListener("beforeprint", print, { capture: true });
    media.removeEventListener("change", onMedia);
  };
}

/** Whether the reader has printed on this visit: what waits for the screen must then be there. */
export const wasPrinted = () => printed;

/** False until the reader prints, then true for the visit. */
export function usePrinted(): boolean {
  return useSyncExternalStore(subscribePrint, wasPrinted, () => false);
}
