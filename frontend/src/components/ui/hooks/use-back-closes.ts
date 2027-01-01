import { useEffect, useRef } from "react";

// Back closes what is open over the page (T186). Opening adds a history entry with no address: Next
// copies its own state to it and does not navigate. While the entry is ours, its `popstate` is
// stopped before Next's listener: the page under it stays as it is.

/** Resolves once a `history.back()` of ours has landed; null when none is on its way. */
let landing: Promise<void> | null = null;

/** What opens waits for it: else the new entry would be the one the browser leaves. */
export const backLanded = () => landing ?? Promise.resolve();

function goBack() {
  landing = new Promise((resolve) => {
    const landed = (event: PopStateEvent) => {
      event.stopImmediatePropagation();
      window.removeEventListener("popstate", landed, true);
      landing = null;
      resolve();
    };
    window.addEventListener("popstate", landed, true);
    window.history.back();
  });
}

/** For what is mounted only while it is open. `onBack` closes it. `release`: closed in any other
 * way, so the entry is taken back. `leave`: a link that replaces the entry was pressed. */
export function useBackCloses(onBack: () => void) {
  const ours = useRef(false);
  const added = useRef(false);
  const back = useRef(onBack);
  back.current = onBack;

  useEffect(() => {
    // Once, though React may run the effect twice.
    if (!added.current) {
      added.current = true;
      ours.current = true;
      window.history.pushState({ viewer: true }, "");
    }
    const onPopState = (event: PopStateEvent) => {
      if (!ours.current) return;
      ours.current = false;
      event.stopImmediatePropagation();
      back.current();
    };
    window.addEventListener("popstate", onPopState, true);
    return () => window.removeEventListener("popstate", onPopState, true);
  }, []);

  return {
    release() {
      if (!ours.current) return;
      ours.current = false;
      goBack();
    },
    leave() {
      ours.current = false;
    },
  };
}
