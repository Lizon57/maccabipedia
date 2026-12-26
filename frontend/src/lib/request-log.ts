// The web server's request line and error line (T62), started once by `instrumentation.ts`.
// The proxy never learns the final status, so this listens to Node's own diagnostics channel:
// `http.server.request.start` for the path and the time, `http.server.response.finish` for the
// status and the ID the proxy put on the response. Node part only (never the edge runtime).
import diagnostics_channel from "node:diagnostics_channel";
import type { IncomingMessage, ServerResponse } from "node:http";
import { PROBE_HEADER } from "./api/gate";
import { isRequestId, REQUEST_ID_HEADER } from "./api/request-id";
import { probeToken } from "./api/site-state";
import { cleanPath, log } from "./log";

type Started = { path: string; at: number };
type HttpEvent = { request: IncomingMessage; response: ServerResponse };

const SLOT = Symbol.for("maccabipedia.requestLog");
const slots = globalThis as unknown as Record<symbol, boolean | undefined>;

/** Not a page view: Next's own files and the API's rewrite (the API logs its own). */
export function isSkipped(path: string): boolean {
  return path.startsWith("/_next/") || path === "/api" || path.startsWith("/api/");
}

/** A reader's own ID must reach no line: where the proxy does not run (a static-file address
 * Next answers with the 404 page) nothing replaces it. Kept only for the API's rewrite (the API
 * checks it) and the gate's own try (the real token). */
function dropReaderId(request: IncomingMessage): void {
  const path = cleanPath(request.url ?? "");
  if (path.startsWith("/api/")) return;
  if (request.headers[PROBE_HEADER] === probeToken()) return;
  delete request.headers[REQUEST_ID_HEADER];
}

/** Subscribe once per process, whatever the number of copies of this module. */
export function startRequestLog(): void {
  if (slots[SLOT]) return;
  slots[SLOT] = true;
  const started = new WeakMap<object, Started>();
  diagnostics_channel.subscribe("http.server.request.start", (message) => {
    const { request } = message as HttpEvent;
    dropReaderId(request);
    started.set(request, { path: cleanPath(request.url ?? ""), at: performance.now() });
  });
  diagnostics_channel.subscribe("http.server.response.finish", (message) => {
    const { request, response } = message as HttpEvent;
    const begin = started.get(request);
    if (begin === undefined || isSkipped(begin.path)) return;
    const id = response.getHeader(REQUEST_ID_HEADER);
    // No ID from the proxy: a static file, not a page view (an incoming ID is never trusted).
    if (typeof id !== "string" || !isRequestId(id)) return;
    const level = process.env.NODE_ENV === "development" ? "debug" : "info";
    const ms = Math.round(performance.now() - begin.at);
    log(level, "request", `${request.method} ${begin.path} ${response.statusCode}`, {
      request_id: id,
      method: request.method,
      path: begin.path,
      status: response.statusCode,
      ms,
    });
  });
}

type ErrorRequest = {
  path: string;
  method: string;
  headers: Record<string, string | string[] | undefined>;
};

/** Next reports one failed render more than once (it renders again for the error page, and that
 * render calls the API again, with other digests): the same ID and message within this long is
 * one line. The message names the API call, so two different failing calls are two lines. */
const SAME_ERROR_MS = 5000;
const recent = new Map<string, number>();

/** The error's message, and the API path when it is an `ApiError` (never its query). */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const url = (error as { url?: unknown }).url;
  if (error.name !== "ApiError" || typeof url !== "string") return error.message;
  let path = url;
  try {
    path = new URL(url).pathname;
  } catch {}
  return `${error.message} ${cleanPath(path)}`;
}

function isRepeat(id: string | null, message: string): boolean {
  if (id === null) return false;
  const now = Date.now();
  for (const [key, at] of recent) if (now - at > SAME_ERROR_MS) recent.delete(key);
  const key = `${id}|${message}`;
  const repeat = recent.has(key);
  recent.set(key, now);
  return repeat;
}

/** Next's `onRequestError`: one `error` line with the ID (when a valid one came). */
export function logRequestError(error: unknown, request: ErrorRequest): void {
  const raw = request.headers[REQUEST_ID_HEADER];
  const id = Array.isArray(raw) ? raw[0] : raw;
  const requestId = isRequestId(id) ? id : null;
  const message = describe(error);
  if (isRepeat(requestId, message)) return;
  const digest = (error as { digest?: unknown } | null)?.digest;
  log("error", "error", message, {
    request_id: requestId,
    method: request.method,
    path: cleanPath(request.path),
    error,
    ...(typeof digest === "string" ? { digest } : {}),
  });
}
