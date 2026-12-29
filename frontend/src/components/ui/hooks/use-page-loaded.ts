"use client";

import { useSyncExternalStore } from "react";

/** Calls back when the page has loaded. */
export function subscribeLoad(onChange: () => void): () => void {
  window.addEventListener("load", onChange);
  return () => window.removeEventListener("load", onChange);
}

/** Whether the page has loaded, now. */
export const pageLoaded = () => document.readyState === "complete";

/** False on the server and until the browser's `load` (the page and the pictures it cannot do
 * without have arrived), true from then on, so also at once after a move inside the site. */
export function usePageLoaded(): boolean {
  return useSyncExternalStore(subscribeLoad, pageLoaded, () => false);
}
