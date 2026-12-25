// The wait for a page or a list (T61): when a move takes longer than `SHOW_AFTER_MS`, a loader
// shows. It lives outside React, read with `useSyncExternalStore`: a `useState` set during a
// navigation is held back until the navigation lands, because Next navigates inside a transition.
// `onRouterTransitionStart` (`instrumentation-client.ts`) starts it; `PageWait` ends it when the
// path or query has changed.

export type WaitType = "push" | "replace" | "traverse";

export type Wait = {
  /** A new path is the page loader's; the same path with another query is the list's. */
  kind: "page" | "list";
  type: WaitType;
  /** The address asked for (path and query, spelled one way). */
  target: string;
  /** The same with its `#`: what "try again" goes to, so a place in the page is kept. */
  address: string;
  /** The place on screen while it is awaited. */
  from: string;
  /** More than `SHOW_AFTER_MS` have passed. */
  shown: boolean;
  /** The reader pressed "try again" and the answer is awaited: the loader, not the card. */
  retrying: boolean;
};

export const SHOW_AFTER_MS = 250;
export const RETRY_MS = 1000;

const BASE = "http://wait.invalid";

type Listener = () => void;

let screen: string | null = null;
let target: string | null = null;
let address = "";
let type: WaitType = "push";
let shown = false;
let retrying = false;
let showTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let snapshot: Wait | null = null;
const listeners = new Set<Listener>();

/** A place, spelled one way: no trailing slash (but the root), the query rewritten by
 * `URLSearchParams` (so `%20` and `+` are one). Two spellings of one address are one place. */
export function normalPlace(pathname: string, search: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const query = new URLSearchParams(search).toString();
  return query === "" ? path : `${path}?${query}`;
}

function here(): string {
  return typeof window === "undefined" ? BASE + currentScreen() : window.location.href;
}

/** The place of an address, resolved against the page on screen: its path and query, without the
 * `#`. `null` for another site. */
export function placeOf(url: string): string | null {
  const parsed = new URL(url, here());
  const origin = typeof window === "undefined" ? BASE : window.location.origin;
  return parsed.origin === origin ? normalPlace(parsed.pathname, parsed.search) : null;
}

function currentScreen(): string {
  if (screen !== null) return screen;
  if (typeof window === "undefined") return "";
  return normalPlace(window.location.pathname, window.location.search);
}

function pathOf(place: string): string {
  const at = place.indexOf("?");
  return at < 0 ? place : place.slice(0, at);
}

/** True when two places differ at most in the query parameters `ignored`: a list that only shows
 * more of itself keeps its cards. */
export function sameExcept(a: string, b: string, ignored: readonly string[]): boolean {
  if (pathOf(a) !== pathOf(b)) return false;
  const rest = (place: string) =>
    [...new URLSearchParams(place.slice(pathOf(place).length))]
      .filter(([name]) => !ignored.includes(name))
      .map(([name, value]) => `${name}=${value}`)
      .sort()
      .join("&");
  return rest(a) === rest(b);
}

function emit(): void {
  snapshot =
    target === null
      ? null
      : {
          kind: pathOf(target) === pathOf(currentScreen()) ? "list" : "page",
          type,
          target,
          address,
          from: currentScreen(),
          shown,
          retrying,
        };
  for (const listener of listeners) listener();
}

function stopTimers(): void {
  if (showTimer !== null) clearTimeout(showTimer);
  if (retryTimer !== null) clearTimeout(retryTimer);
  showTimer = null;
  retryTimer = null;
}

/** Nothing is awaited any more. */
export function clearWait(): void {
  if (target === null) return;
  stopTimers();
  target = null;
  address = "";
  shown = false;
  retrying = false;
  emit();
}

/** A move has started (`onRouterTransitionStart`). The same place as the one on screen starts no
 * wait and ends one: `HashEntries` sends `popstate` again, and a `#` link changes nothing. A newer
 * move replaces the target but not the clock, so quick typing still gets its loader and a shown one
 * does not blink. */
export function startWait(url: string, moveType: WaitType): void {
  const place = placeOf(url);
  if (place === null || place === currentScreen()) {
    clearWait();
    return;
  }
  target = place;
  address = place + new URL(url, here()).hash;
  type = moveType;
  if (showTimer === null && !shown) {
    showTimer = setTimeout(() => {
      showTimer = null;
      shown = true;
      emit();
    }, SHOW_AFTER_MS);
  }
  emit();
}

/** The page on screen changed to `place` (path and query): whatever was awaited has landed, or
 * was left for another page. */
export function endWait(place: string): void {
  screen = normalPlace(pathOf(place), place.slice(pathOf(place).length));
  clearWait();
}

/** "Try again" was pressed: the loader shows for `RETRY_MS`, then the card again if still waiting. */
export function markRetry(): void {
  if (target === null) return;
  if (retryTimer !== null) clearTimeout(retryTimer);
  retrying = true;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    retrying = false;
    emit();
  }, RETRY_MS);
  emit();
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getWait = (): Wait | null => snapshot;
export const getServerWait = (): Wait | null => null;

/** For tests: back to the start. */
export function resetWait(): void {
  stopTimers();
  screen = null;
  target = null;
  shown = false;
  retrying = false;
  snapshot = null;
}
