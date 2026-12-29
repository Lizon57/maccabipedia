// Next's instrumentation hook (T62). Also built for the edge: the Node part is imported only
// when this is the Node runtime.
import { log } from "./lib/log";

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startRequestLog } = await import("./lib/request-log");
  startRequestLog();
  // Said once, as the server starts: without it a site shows no picture and nothing fails (T53).
  if (process.env.NODE_ENV === "production" && !process.env.PICTURES_URL) {
    log("warning", "pictures_off", "PICTURES_URL is not set: no picture from outside storage");
  }
}

export async function onRequestError(
  error: unknown,
  request: { path: string; method: string; headers: Record<string, string | string[] | undefined> },
): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logRequestError } = await import("./lib/request-log");
  logRequestError(error, request);
}
