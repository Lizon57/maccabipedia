"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

// What the reader set on this visit of a page, by the router's `bfcacheId` and a key. Back and
// forward keep the id, so the page is drawn as it was left; a link or a reload gets a new one (or
// an empty map), so nothing else is remembered. The App Router keeps no component state itself.
const kept = new Map<string, unknown>();
export const KEEP_MAX = 200;

/** The value kept for this visit and key, or `initial`. */
export function readVisit<T>(bfcacheId: number | string, key: string | null, initial: T): T {
  const full = key === null ? null : `${bfcacheId}|${key}`;
  return full !== null && kept.has(full) ? (kept.get(full) as T) : initial;
}

/** Keeps a value for this visit and key; a `null` key keeps nothing. */
export function keepVisit(bfcacheId: number | string, key: string | null, value: unknown): void {
  if (key === null) return;
  const full = `${bfcacheId}|${key}`;
  kept.delete(full);
  kept.set(full, value);
  // Oldest first: a long session keeps the map small.
  const oldest = kept.keys().next().value;
  if (kept.size > KEEP_MAX && oldest !== undefined) kept.delete(oldest);
}

/** `useState` whose value comes back on Back and forward (and only there). A `null` key keeps
 * nothing. On a first load the map is empty, so the server and the first client render agree. */
export function useVisitState<T>(key: string | null, initial: T): [T, (next: T) => void] {
  const { bfcacheId } = useRouter();
  const [value, setValue] = useState<T>(() => readVisit(bfcacheId, key, initial));

  // Stable between renders, so an effect that depends on it does not restart each time.
  const set = useCallback(
    (next: T) => {
      keepVisit(bfcacheId, key, next);
      setValue(next);
    },
    [bfcacheId, key],
  );

  return [value, set];
}
