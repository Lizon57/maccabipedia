"use client";

import { type ReactNode, useEffect, useState } from "react";
import { AT_TOP, headerAt, JUMP_EVENT } from "@/lib/header-scroll";

/** A jump's own scrolling is over once the page has rested this long (ms). */
const REST_MS = 150;

/** The `<header>` element. It stays at the top of the window, and says by `data-slim` that the
 * reader has left the page's top and by `data-up` that they are scrolling back up; what changes, and
 * how, is all in the CSS. The header keeps its full room in the page either way, so nothing below it
 * moves. `data-read-line`: the table of contents draws the reader's progress in its yellow line, and
 * says by `data-reading` that it does. */
export function HeaderFrame({ className, children }: { className?: string; children: ReactNode }) {
  const [state, setState] = useState({ slim: false, up: false });
  useEffect(() => {
    // The browser tests wait for this before any click or key: earlier, nothing answers.
    document.documentElement.dataset.hydrated = "";
    let scroll = AT_TOP;
    let jumpedAt = -Infinity;
    const onScroll = () => {
      const now = performance.now();
      const jump = now - jumpedAt < REST_MS;
      if (jump) jumpedAt = now;
      scroll = headerAt(scroll, window.scrollY, jump);
      const { slim, up } = scroll;
      setState((prev) => (prev.slim === slim && prev.up === up ? prev : { slim, up }));
    };
    // The page is about to move by itself: a link to a place in it, or focus going out of view.
    const onJump = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      const own = event.type === JUMP_EVENT;
      const link = event.type === "click" && target?.closest('a[href^="#"]');
      if (own || link || event.type === "focusin") jumpedAt = performance.now();
      // The whole header showing (`up`) would give the jump its big padding: drop it before the
      // scroll starts, not at the first scroll event.
      if (own || link) {
        scroll = headerAt(scroll, window.scrollY, true);
        setState((prev) => (prev.up === false ? prev : { slim: scroll.slim, up: false }));
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onJump, true);
    document.addEventListener("focusin", onJump);
    document.addEventListener(JUMP_EVENT, onJump);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onJump, true);
      document.removeEventListener("focusin", onJump);
      document.removeEventListener(JUMP_EVENT, onJump);
    };
  }, []);
  return (
    <header
      className={className}
      data-slim={state.slim ? "" : undefined}
      data-up={state.up ? "" : undefined}
      data-read-line=""
    >
      {children}
    </header>
  );
}
