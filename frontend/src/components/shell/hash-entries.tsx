"use client";

import { useEffect } from "react";

/** The place of a page in history: its path and query, without the `#`. */
function placeOf(): string {
  return window.location.pathname + window.location.search;
}

/** Makes Back and Forward work over a link to a place on the same page (`#main-content`, a song's
 * note). A plain `#` link makes a history entry that has no state, and Next's own `popstate` handler
 * returns at once on such an entry: the address goes back and the page stays. So the state of the page
 * is kept when such a link is pressed, and given to the new entry at the `popstate` the browser sends:
 * at the press itself in Chrome, which is why it outlives a reload, else when the reader returns
 * (Next reads the state of the event, so the event is sent again with it). The links stay plain
 * links: the skip link works before the scripts load, and no entry is added or removed. */
export function HashEntries() {
  useEffect(() => {
    const kept = new Map<string, unknown>();

    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
      if (link && window.history.state !== null) kept.set(placeOf(), window.history.state);
    };

    const onPopState = (event: PopStateEvent) => {
      if (event.state !== null) return;
      const state = kept.get(placeOf());
      if (state === undefined) return;
      // Next handles the event after this one, and reads its state: replace it by one that has it.
      event.stopImmediatePropagation();
      window.history.replaceState(state, "");
      window.dispatchEvent(new PopStateEvent("popstate", { state }));
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState, true);
    };
  }, []);
  return null;
}
