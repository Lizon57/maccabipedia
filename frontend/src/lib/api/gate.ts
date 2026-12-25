// What the proxy (the gate, T36) and the `/unavailable` page agree on. No `server-only`: the
// proxy bundle imports it.
import type { ApiState } from "./health";

/** Request header the proxy sets on the rewrite to `/unavailable`; it carries the state. The
 * proxy removes any incoming one, so only the proxy can make the page appear. */
export const UNAVAILABLE_HEADER = "x-site-unavailable";

export const UNAVAILABLE_PATH = "/unavailable";

/** The state the header names, or null (absent or anything else). */
export function unavailableState(value: string | null): Exclude<ApiState, "ok"> | null {
  return value === "down" || value === "contract" ? value : null;
}

// Left-to-right isolates around a command or a name, so it keeps its order in Hebrew text.
const ltr = (text: string): string => `\u2066${text}\u2069`;
const DEV = "מצב פיתוח: ";
const RESTART = `הפעילו מחדש עם ${ltr("pnpm dev")}.`;

/** The line for the developer on the page, in development only. */
export function developerNote(state: Exclude<ApiState, "ok">): string {
  if (state === "down") return `${DEV}ה-${ltr("API")} לא עונה. ${RESTART}`;
  return (
    `${DEV}ה-${ltr("API")} בגרסה אחרת מזו של האתר. ${RESTART} ` +
    `אם שיניתם את הסכמה של ה-${ltr("API")}: ${ltr("uv run mp-api openapi")} ב-${ltr("backend")}, ` +
    `ואז ${ltr("pnpm api:types")} ב-${ltr("frontend")}.`
  );
}

// What the gate tells the page (T18). Each is a request header the proxy sets and whose
// incoming copies it deletes, so a reader cannot forge one.

/** `ok`, `down` or `contract`: the API's state as the gate saw it. */
export const STATE_HEADER = "x-site-state";

/** The data version the API answered health with, only when the state is `ok`. */
export const VERSION_HEADER = "x-site-version";

/** Marks the gate's own request for a page while the API is not good; it carries a token that
 * only this web server knows. Any request with the header starts no asking of its own: a reader
 * who forges it only gets a page that may fail. */
export const PROBE_HEADER = "x-site-probe";

/** Set on the rewrite to `NOT_FOUND_PATH`: the 404 page needs no kept answer, so with the API
 * not good it is drawn with whatever menu there is (none is no failure). */
export const NOT_FOUND_HEADER = "x-site-not-found";

/** An address no route has: the gate rewrites an unknown page to it, and the page of
 * `not-found.tsx` answers with status 404 and the whole site around it. */
export const NOT_FOUND_PATH = "/page-not-found";
