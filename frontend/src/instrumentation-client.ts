import { clearWait, getWait, startWait, type WaitType } from "@/lib/navigation-wait";

/** Next's public hook, called at the start of every move: links, `router.push` / `replace`, Back and
 * Forward. A plain `#` link, a new-tab click and a download never reach it. */
export function onRouterTransitionStart(url: string, type: WaitType): void {
  startWait(url, type);
}

// Next gives no signal for "this move is over", only for its start. It writes the address into the
// history when a move commits, whatever page it lands on, so a write ends the wait: a move that
// ends on the page already on screen (a redirect back, a query that changes nothing) has no new
// path or query for `PageWait` to see, and would leave the page covered for good. A move still
// waiting for its answer, slow or offline, has written nothing.
// The wait ends just after the write, because Next writes inside `useInsertionEffect`, where React
// forbids updates. Only the wait of that moment: `HashEntries` writes and then starts a move (Back).
for (const name of ["pushState", "replaceState"] as const) {
  const write = window.history[name];
  window.history[name] = function (this: History, ...args: Parameters<History["pushState"]>) {
    const ended = getWait();
    write.apply(this, args);
    if (ended === null) return;
    queueMicrotask(() => {
      if (getWait() === ended) clearWait();
    });
  };
}
