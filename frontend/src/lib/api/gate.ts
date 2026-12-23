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
