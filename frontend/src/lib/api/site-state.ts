// What the gate (`proxy.ts`) remembers between views (T18): the last health check, the one in
// flight, and the list of pages of the data version. No `server-only`: the proxy bundle is not
// a server component bundle. Kept on `globalThis` so every copy of the module shares it.
import { type PageSet, pageSetOf } from "../page-exists";
import { API_BASE_URL } from "./base-url";
import { type ApiHealth, checkHealth, HEALTH_TIMEOUT_MS } from "./health";
import type { PageList } from "./types";

/** A good check (or a failure that came at once) is believed this long: a view after the API
 * returns with new data sees it at most this late. */
export const FRESH_MS = 1000;
/** A check that ran out of time is believed this long, so a hung API costs one wait per 5 s
 * and not one per view. */
export const HUNG_MS = 5000;
/** The list of pages is asked again this often (the age of a kept answer, `kept.ts`). */
export const PAGES_MAX_AGE_MS = 10 * 60 * 1000;

type State = {
  token: string;
  health: { value: ApiHealth; until: number } | null;
  checking: Promise<ApiHealth> | null;
  pages: { set: PageSet; at: number } | null;
  loading: { version: string; promise: Promise<PageSet | null> } | null;
  /** The version whose list failed to load, and until when it is not asked again. */
  loadFailed: { version: string; until: number } | null;
};

const SLOT = Symbol.for("maccabipedia.siteState");
const slots = globalThis as unknown as Record<symbol, State | undefined>;

function fresh(): State {
  return {
    token: crypto.randomUUID(),
    health: null,
    checking: null,
    pages: null,
    loading: null,
    loadFailed: null,
  };
}

function state(): State {
  const found = slots[SLOT] ?? fresh();
  slots[SLOT] = found;
  return found;
}

/** Forget everything (tests). */
export function resetSiteState(): void {
  slots[SLOT] = fresh();
}

/** The secret of this web server: the gate's own request carries it (`PROBE_HEADER`). */
export const probeToken = (): string => state().token;

/** The API's state, asked at most once per `FRESH_MS` (`HUNG_MS` after a wait that ran out);
 * views at the same moment share one check. */
export function siteHealth(): Promise<ApiHealth> {
  const memory = state();
  if (memory.health !== null && Date.now() < memory.health.until) {
    return Promise.resolve(memory.health.value);
  }
  if (memory.checking !== null) return memory.checking;
  const checking = checkHealth().then((value) => {
    memory.health = { value, until: Date.now() + (value.timedOut ? HUNG_MS : FRESH_MS) };
    memory.checking = null;
    return value;
  });
  memory.checking = checking;
  return checking;
}

async function loadPages(version: string): Promise<PageSet | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/pages`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (response.status !== 200) return null;
    return pageSetOf((await response.json()) as PageList, version);
  } catch {
    return null;
  }
}

/** The pages of the data version, or null when they are not known (the gate then lets every
 * page through, and the page's own `notFound()` answers). With the API not good, the last list
 * that was loaded, whatever its version. */
export async function knownPages(health: ApiHealth): Promise<PageSet | null> {
  const memory = state();
  const { version } = health;
  if (health.state !== "ok" || version === null) return memory.pages?.set ?? null;
  const held = memory.pages;
  // The list is of the data version and, like a kept answer, ages out: a rule fixed in the API's
  // code on the same data (who has a player page) shows. In development, as long as health.
  const maxAge = process.env.NODE_ENV === "development" ? FRESH_MS : PAGES_MAX_AGE_MS;
  if (held?.set.version === version && Date.now() - held.at < maxAge) return held.set;
  if (memory.loadFailed?.version === version && Date.now() < memory.loadFailed.until) {
    return held?.set.version === version ? held.set : null; // a reload failed: keep the old list
  }
  if (memory.loading?.version !== version) {
    const promise = loadPages(version).then((pages) => {
      // Only the load the gate still wants: a slow answer asked under an older version must
      // not overwrite a newer list.
      if (memory.loading?.version !== version) return pages;
      memory.loading = null;
      if (pages === null) memory.loadFailed = { version, until: Date.now() + HUNG_MS };
      else memory.pages = { set: pages, at: Date.now() };
      return pages ?? (held?.set.version === version ? held.set : null);
    });
    memory.loading = { version, promise };
  }
  return memory.loading.promise;
}
