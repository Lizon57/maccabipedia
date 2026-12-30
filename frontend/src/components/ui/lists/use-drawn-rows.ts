"use client";

import { useEffect } from "react";
import { flushSync } from "react-dom";
import { useVisitState } from "@/components/ui/hooks/use-visit-state";

/** Rows a long list draws at once, and by how many more as the reader nears the end (T118). 100
 * took the titled players over 200 ms on a slowed processor. */
export const PIECE = 50;

/** Draws a long list in pieces: the whole list is here, the box holds `drawn` of it. The number is
 * kept for the visit and is there in the first draw, before the box's place comes back. A new
 * `resetKey` (a new choice) starts again. Printing draws every row at once: `beforeprint` for
 * `page.pdf()` and `window.print()`, the print media for who changes only that. The rows stay drawn
 * for the visit, so a place reached after it comes back on Back. `id`: unique on the page. */
export function useDrawnRows<Row>(id: string, rows: readonly Row[], resetKey = "") {
  const first = { key: resetKey, count: PIECE };
  const [kept, setKept] = useVisitState(`drawn-rows|${id}`, first);
  const count = kept.key === resetKey ? kept.count : PIECE;
  const held = rows.length > count;

  // Else a choice made and taken back would find the old number, its box at the top.
  useEffect(() => {
    if (kept.key !== resetKey) setKept({ key: resetKey, count: PIECE });
  }, [kept.key, resetKey, setKept]);

  useEffect(() => {
    if (!held) return;
    const media = matchMedia("print");
    // In `flushSync`: the paper is laid out as soon as the event returns.
    const all = () => flushSync(() => setKept({ key: resetKey, count: Number.POSITIVE_INFINITY }));
    const onMedia = () => {
      if (media.matches) all();
    };
    addEventListener("beforeprint", all);
    media.addEventListener("change", onMedia);
    return () => {
      removeEventListener("beforeprint", all);
      media.removeEventListener("change", onMedia);
    };
  }, [held, resetKey, setKept]);

  return {
    drawn: held ? rows.slice(0, count) : rows,
    onNearEnd: () => {
      if (held) setKept({ key: resetKey, count: count + PIECE });
    },
  };
}
