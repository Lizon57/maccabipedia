// Next's instrumentation hook (T62). Also built for the edge: the Node part is imported only
// when this is the Node runtime.
import { log } from "./lib/log";
import { siteUrl } from "./lib/site-url";

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startRequestLog } = await import("./lib/request-log");
  startRequestLog();
  if (process.env.NODE_ENV !== "production") return;
  // Said once, as the server starts: without these nothing fails, only pictures are missing.
  if (!process.env.PICTURES_URL) {
    log("warning", "pictures_off", "PICTURES_URL is not set: no picture from outside storage");
  }
  if (siteUrl() === null) {
    log(
      "warning",
      "site_url_off",
      "SITE_URL is not set, or does not start with https://: a shared link has no picture",
    );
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
