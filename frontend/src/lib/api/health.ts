// The gate's question (T36): is the API there, and is it the one this site was built for?
// Used by `proxy.ts` (through `site-state.ts`) before every page. No `server-only` (the proxy
// bundle is not a server component bundle), but it is as server-side as `client.ts`: it reads
// process.env.
import { log } from "../log";
import { API_BASE_URL } from "./base-url";
import { OPENAPI_SHA256 } from "./schema.gen";

/** `ok`; `down` (no good answer in time); `contract`: it answers, with another contract. */
export type ApiState = "ok" | "down" | "contract";

/** The state, the data version it answered with (only when `ok`), and whether the wait ran out:
 * a hung API, which the gate does not ask again at once (T18). */
export type ApiHealth = { state: ApiState; version: string | null; timedOut: boolean };

export const HEALTH_TIMEOUT_MS = 2000;

/** Every "down" goes through here and says why in the web server's log (T56): one line a check. */
function down(reason: string, timedOut = false): ApiHealth {
  log("error", "api_down", `The API at ${API_BASE_URL} counts as down: ${reason}.`);
  return { state: "down", version: null, timedOut };
}

/** `fetch` hides the cause of a failed call (`ECONNRESET`, `UND_ERR_SOCKET`) in `error.cause`. */
function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const { cause } = error;
  if (cause instanceof Error) {
    const code = (cause as { code?: unknown }).code;
    return `${error.message} (${typeof code === "string" ? `${code}: ` : ""}${cause.message})`;
  }
  return error.message;
}

/** Never throws, and never takes longer than `HEALTH_TIMEOUT_MS` (the body is read under the
 * same signal). Any difference of the contract hash counts: a hash has no order. */
export async function checkHealth(): Promise<ApiHealth> {
  const url = `${API_BASE_URL}/api/health`;
  let body: unknown;
  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (response.status !== 200) return down(`/api/health answered status ${response.status}`);
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("application/json")) {
      return down(`/api/health answered content type "${type}", not JSON`);
    }
    body = await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return down(`no answer in ${HEALTH_TIMEOUT_MS} ms`, true);
    }
    return down(`the call failed: ${describeError(error)}`);
  }
  if (typeof body !== "object" || body === null) return down("the body is not an object");
  const { status, openapi_sha256: hash, data_version: version } = body as Record<string, unknown>;
  if (status !== "ok") return down(`the body says status ${JSON.stringify(status)}`);
  if (hash === OPENAPI_SHA256) {
    // A good answer with no version cannot say what is current: nothing can be kept under it.
    return typeof version === "string"
      ? { state: "ok", version, timedOut: false }
      : down("the body has no data version");
  }
  log(
    "error",
    "api_contract",
    `The API at ${API_BASE_URL} serves another contract than this site was built with: ` +
      `API ${typeof hash === "string" ? hash : "(none)"}, site ${OPENAPI_SHA256}. ` +
      "Restart the API from this checkout (`pnpm dev` from the repo root), or rebuild the site. " +
      "If the API schema changed: run `uv run mp-api openapi` in backend/, then `pnpm api:types` in frontend/.",
  );
  return { state: "contract", version: null, timedOut: false };
}
